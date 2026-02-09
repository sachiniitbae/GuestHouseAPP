import threading
import sys
import os
import time

def kill_sys():
    print("Thread: Attempting sys.exit(0)...")
    try:
        sys.exit(0)
    except SystemExit:
        print("Thread: SystemExit caught (expected behavior in thread)")

def kill_os():
    print("Thread: Attempting os._exit(0)...")
    os._exit(0)

print("Main: Starting thread with sys.exit...")
t = threading.Thread(target=kill_sys)
t.start()
t.join()
print("Main: Thread finished. Main is still alive (sys.exit failed to kill process).")

print("Main: Starting thread with os._exit...")
t = threading.Thread(target=kill_os)
t.start()
t.join()
print("Main: This line should NOT verify if os._exit works.")
