# Builds docs\weekly-budget.apk from the pages in docs. Raise $version for every new release.
$version = 2
$ErrorActionPreference = 'Stop'
$sdk = "${env:ProgramFiles(x86)}\Android\android-sdk"
$tools = (Get-ChildItem "$sdk\build-tools" | Sort-Object { [version]$_.Name } | Select-Object -Last 1).FullName
$jar = "$sdk\platforms\android-36\android.jar"
$env:JAVA_HOME = (Get-ChildItem "$env:ProgramFiles\Android\openjdk" | Select-Object -Last 1).FullName
$java = "$env:JAVA_HOME\bin"
$docs = Join-Path $PSScriptRoot '..\docs'
$out = Join-Path $env:TEMP 'weekly-budget-build'
# Phones only accept an update signed with the same key, so keep a copy of this file.
$key = "$env:USERPROFILE\.android\debug.keystore"
function Test-Step($name) { if ($LASTEXITCODE) { throw "$name failed" } }

if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Force "$out\assets\www\icons", "$out\classes", "$out\dex", (Split-Path $key) | Out-Null
Copy-Item "$docs\index.html", "$docs\style.css", "$docs\app.js", "$docs\manifest.webmanifest" "$out\assets\www"
Copy-Item "$docs\icons\*.png" "$out\assets\www\icons"

& "$tools\aapt2.exe" compile --dir "$PSScriptRoot\res" -o "$out\res.zip"; Test-Step 'aapt2 compile'
& "$tools\aapt2.exe" link -o "$out\app.apk" -I $jar --manifest "$PSScriptRoot\AndroidManifest.xml" --java "$out\gen" --min-sdk-version 27 --target-sdk-version 34 --version-code $version --version-name "$version.0" "$out\res.zip"; Test-Step 'aapt2 link'
$sources = Get-ChildItem "$PSScriptRoot\src", "$out\gen" -Recurse -Filter *.java | ForEach-Object FullName
& "$java\javac.exe" -encoding UTF-8 -source 11 -target 11 -nowarn -Xlint:-options -classpath $jar -d "$out\classes" $sources; Test-Step 'javac'
& "$java\jar.exe" cf "$out\classes.jar" -C "$out\classes" .; Test-Step 'jar'
& "$tools\d8.bat" --release --min-api 27 --lib $jar --output "$out\dex" "$out\classes.jar"; Test-Step 'd8'
& "$java\jar.exe" uf "$out\app.apk" -C "$out\dex" classes.dex; Test-Step 'jar'
# aapt2 on Windows stores asset names with backslashes, which Android cannot open, so jar adds them
& "$java\jar.exe" uf "$out\app.apk" -C $out assets; Test-Step 'jar'
if ((& "$java\jar.exe" tf "$out\app.apk") -notcontains 'assets/www/index.html') { throw 'the pages are missing from the app' }
& "$tools\zipalign.exe" -f 4 "$out\app.apk" "$out\aligned.apk"; Test-Step 'zipalign'
if (-not (Test-Path $key)) {
    & "$java\keytool.exe" -genkeypair -keystore $key -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Android Debug,O=Android,C=US'; Test-Step 'keytool'
}
& "$tools\apksigner.bat" sign --ks $key --ks-pass pass:android --ks-key-alias androiddebugkey --out "$docs\weekly-budget.apk" "$out\aligned.apk"; Test-Step 'apksigner'
Remove-Item "$docs\weekly-budget.apk.idsig" -ErrorAction SilentlyContinue
& "$tools\apksigner.bat" verify "$docs\weekly-budget.apk"; Test-Step 'verify'
Get-Item "$docs\weekly-budget.apk" | Select-Object Name, Length
