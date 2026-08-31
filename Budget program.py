import json          # ใช้สำหรับแปลงข้อมูล dict <-> ไฟล์ json
import os             # ใช้เช็คว่ามีไฟล์อยู่แล้วหรือยัง
from datetime import date  # ใช้ดึงวันที่ปัจจุบัน

FILENAME = "budget_data.json"   # ชื่อไฟล์ที่จะใช้เก็บข้อมูลถาวร

def load_data():
    # ฟังก์ชันสำหรับโหลดข้อมูลเก่าจากไฟล์ (ถ้ามี)
    if os.path.exists(FILENAME):           # เช็คว่าไฟล์นี้เคยถูกสร้างไว้แล้วหรือไม่
        with open(FILENAME, "r", encoding="utf-8") as f:  # เปิดไฟล์เพื่ออ่าน
            return json.load(f)            # แปลงข้อมูล json ในไฟล์ให้กลายเป็น dict แล้ว return ออกไป
    return {}                              # ถ้ายังไม่มีไฟล์ ให้เริ่มต้นด้วย dict ว่าง

def save_data(data):
    # ฟังก์ชันสำหรับบันทึก dict ข้อมูลลงไฟล์
    with open(FILENAME, "w", encoding="utf-8") as f:      # เปิดไฟล์เพื่อเขียน (ถ้ามีอยู่แล้วจะถูกเขียนทับ)
        json.dump(data, f, ensure_ascii=False, indent=2)  # แปลง dict เป็น json แล้วเขียนลงไฟล์
        # ensure_ascii=False -> ให้เก็บภาษาไทยได้ตรงตัว ไม่ใช่ \uXXXX
        # indent=2 -> จัดรูปแบบไฟล์ให้อ่านง่าย

# โหลดข้อมูลเก่า
data = load_data()
# เริ่มถาม
print("Hi, Do you want to know your budget today?")
budget_per_month = float(input("Enter your budget here: "))

expenses = input("Enter up expenses, separated by spaces: ").split()

if len(expenses) > 10:
    print("Please enter no more than 10 expenses.")
else:
    total_outcome = sum(float(e) for e in expenses)
    total_today = budget_per_month - total_outcome

    print(f"Your remaining budget is {total_today:.4f} Baht.")

    # บันทึกข้อมูลของวันนี้ ใช้วันที่จริงเป็น key
    today = str(date.today())  # เช่น "2026-08-29"
    data[today] = {
        "budget": budget_per_month,
        "expenses": [float(e) for e in expenses],
        "remaining": total_today
    }

    save_data(data)

    # รวมยอดทั้งเดือน (กรองเฉพาะวันที่อยู่ในเดือนเดียวกับวันนี้)
    this_month = today[:7]  # "2026-08"
    month_total_remaining = sum(
        v["remaining"] for k, v in data.items() if k.startswith(this_month)
    )
    print(f"Total remaining budget this month: {month_total_remaining:.4f} Baht.") #แสดงยอด