import json
import os
from datetime import date

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
FILENAME = os.path.join(SCRIPT_DIR, "budget_data.json")

def load_data():
    if os.path.exists(FILENAME):
        with open(FILENAME, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}

def save_data(data):
    with open(FILENAME, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def ask_numbers(prompt):
    # keep asking until everything typed is a number that is 0 or more
    while True:
        try:
            numbers = [float(x) for x in input(prompt).split()]
        except ValueError:
            print("Please enter numbers only, for example: 50 120.5")
            continue
        if all(0 <= n < float("inf") for n in numbers):
            return numbers
        print("Please enter numbers that are 0 or more.")

def ask_budget(prompt):
    while True:
        numbers = ask_numbers(prompt)
        if len(numbers) == 1:
            return numbers[0]
        print("Please enter one number.")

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
    month_entry["budget"] = ask_budget("Enter your budget for this month: ")
else:
    print(f"(Using existing budget for {this_month}: {month_entry['budget']:.2f} Baht)")

expenses = ask_numbers("Enter what you spent (one or more amounts, separated by spaces): ")

# add to anything already recorded today
today_expenses = month_entry["days"].get(today, []) + expenses
today_total = sum(today_expenses)

month_entry["days"][today] = today_expenses

# sum every expense across every day recorded this month
total_spent_month = sum(
    sum(day_expenses) for day_expenses in month_entry["days"].values()
)

remaining = month_entry["budget"] - total_spent_month

save_data(data)

print(f"Today's expenses: {today_total:.4f} Baht.")
print(f"Total spent this month so far: {total_spent_month:.4f} Baht.")
print(f"Remaining budget for {this_month}: {remaining:.4f} Baht.")
if remaining < 0:
    print(f"⚠️ You have exceeded your monthly budget by {-remaining:.4f} Baht!")
else:
    print("Beware about your budget before using it!")