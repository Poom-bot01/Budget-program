import json
import os
from datetime import date

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
FILENAME = "budget_data.json"

def load_data():
    if os.path.exists(FILENAME):
        with open(FILENAME, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}

def save_data(data):
    with open(FILENAME, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

data = load_data()

today = str(date.today())
this_month = today[:7]  # e.g. "2026-08"

# create this month's entry if it's a new month
if this_month not in data:
    data[this_month] = {"budget": None, "days": {}}

month_entry = data[this_month]

print("Hello Poom, do you want to know your budget today?")

# only ask for the monthly budget ONCE per month
if month_entry["budget"] is None:
    month_entry["budget"] = float(input("Enter your budget for this month: "))
else:
    print(f"(Using existing budget for {this_month}: {month_entry['budget']:.2f} Baht)")

expenses = input("Enter up to 10 expenses, separated by spaces: ").split()

if len(expenses) > 10:
    print("Please enter no more than 10 expenses.")
elif len(expenses) < 0:
    print(f"⚠️ You have exceeded your monthly budget by {-expenses:.4f} Baht!")

else:
    today_expenses = [float(e) for e in expenses]
    today_total = sum(today_expenses)

    month_entry["days"][today] = today_expenses  # overwrite today if run twice

    # sum every expense across every day recorded this month
    total_spent_month = sum(
        sum(day_expenses) for day_expenses in month_entry["days"].values()
    )

    remaining = month_entry["budget"] - total_spent_month

    save_data(data)

    print(f"Today's expenses: {today_total:.4f} Baht.")
    print(f"Total spent this month so far: {total_spent_month:.4f} Baht.")
    print(f"Remaining budget for {this_month}: {remaining:.4f} Baht.")
    print("Beware about your budget before using it!")