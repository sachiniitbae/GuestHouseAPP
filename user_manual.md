# Guest House Management System - User Manual

## Login
- Default credentials are **admin** / **admin123**.
- Please change these or create a new user in the database for production use.

## Dashboard
The Dashboard provides a real-time overview of the guesthouse status.
- **Stats Tiles**: Click on any tile to filter the details table below.
    - **Total Rooms**: Shows all rooms.
    - **Active Bookings**: Shows all currently engaged rooms.
    - **Check-ins Today**: Shows bookings starting today.
    - **Check-outs Today**: Shows bookings ending today.
    - **Total Revenue**: Shows estimated revenue from all active bookings.

- **Search**: Use the search bar at the top right to find guests by Name, Email, or Phone. Results appear instantly as you type.

- **Quick Actions**:
    - **Check In**: For bookings starting today, click the "Check In" button.
    - **Check Out**: For active bookings causing checkout today, click "Check Out".
    - **Keys**: Toggle "Keys: Yes/No" to track key returns.
    - **Payment**: Toggle "Received/Pending" to track payment status.

## Calendar
The Calendar view shows a **14-day rolling window** of all rooms.
- **View Bookings**: Existing bookings are shown as colored bars spanning the dates. Hover to see the guest name.
- **Create Booking**: Click on any **empty cell** to start a booking for that room on that date.
- **Edit Booking**: Click on an **existing booking bar** to edit details, change rooms, or cancel.

## Bookings Management
- **New Booking**: Click "+ New Booking" to open the form. You can select multiple rooms (hold Ctrl/Cmd) for a single guest.
- **Edit/Delete**: Use the action buttons in the table row.
- **Sorting**: Click column headers (Guest, Room, Check In, etc.) to sort the table.

## Rooms Management
- **Add Room**: Click "+ Add Room" to configure a new room.
- **Emergency Rooms**: Check "Emergency Room Only?" to mark a room as restricted (shown in red in the Calendar, capacity hidden).

## Admin Tools
Located on the Dashboard top bar:
- **Export Excel**: Downloads a full report of all bookings as an `.xlsx` file.
- **Backup DB**: Downloads the current `guesthouse.db` database file for safekeeping.

## Guest History
- Click on any **Guest Name** (blue link) in the Dashboard or Bookings table to view:
    - Entire booking history.
    - Total completed stays.
    - Total revenue generated.
