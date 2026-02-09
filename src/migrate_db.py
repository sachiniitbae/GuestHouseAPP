import sqlite3
import os

# Database file path (usually instance/guesthouse.db or just guesthouse.db depending on config)
# Based on app.py: app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///guesthouse.db'
db_path = 'instance/guesthouse.db'

if not os.path.exists(db_path):
    print(f"Database not found at {db_path}. Trying 'guesthouse.db'...")
    db_path = 'guesthouse.db'

if not os.path.exists(db_path):
    print("Database file not found!")
    exit(1)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    print("Checking for payment_status column...")
    try:
        cursor.execute("SELECT payment_status FROM booking LIMIT 1")
        print("payment_status exists.")
    except sqlite3.OperationalError:
        print("payment_status does not exist. Adding...")
        cursor.execute("ALTER TABLE booking ADD COLUMN payment_status VARCHAR(20) DEFAULT 'pending'")
        conn.commit()
        print("payment_status added.")

    print("Checking for keys_returned column...")
    try:
        cursor.execute("SELECT keys_returned FROM booking LIMIT 1")
        print("keys_returned exists.")
    except sqlite3.OperationalError:
        print("keys_returned does not exist. Adding...")
        try:
            cursor.execute("ALTER TABLE booking ADD COLUMN keys_returned BOOLEAN DEFAULT 0")
            conn.commit()
            print("keys_returned added.")
        except Exception as e:
            print(f"Error adding keys_returned: {e}")
except Exception as e:
    print(f"An error occurred: {e}")
finally:
    if conn:
        conn.close()

# Separate connection for phone migration to avoid transaction issues
# Separate connection for phone migration to avoid transaction issues
# Using instance/guesthouse.db as that seems to be the active one
conn = sqlite3.connect('d:/Code/GuestHouseAPP/instance/guesthouse.db')
cursor = conn.cursor()

print("Checking for customer_phone column...")
try:
    cursor.execute("SELECT customer_phone FROM booking LIMIT 1")
    print("customer_phone exists.")
except sqlite3.OperationalError:
    print("customer_phone does not exist. Adding...")
    try:
        cursor.execute("ALTER TABLE booking ADD COLUMN customer_phone VARCHAR(20)")
        conn.commit()
        print("customer_phone added.")
    except Exception as e:
        print(f"Error adding customer_phone: {e}")
finally:
    if conn:
        conn.close()
