# Guest House Management System

A comprehensive, desktop-based application for managing guesthouse operations. Designed for efficiency and ease of use, it handles everything from booking management to room configuration and financial reporting.

![Icon](icon.ico)

## Features at a Glance

*   **Interactive Dashboard**: Real-time overview of active bookings, check-ins, check-outs, and revenue.
*   **Visual Calendar**: 14-day rolling timeline view of room availability and occupancy.
*   **Booking Management**: Support for single and multi-room bookings, group reservations, and guest history.
*   **Search**: Instant search for guests by name, email, or phone number.
*   **Room Configuration**: Manage room types, pricing, and designate "Emergency" rooms.
*   **Admin Tools**: detailed Excel exports and one-click database backups.
*   **Secure**: Built-in authentication and local data storage.

## Documentation

*   [User Manual](user_manual.md): Detailed guide on how to use all features.
*   [Changelog](changelog.md): History of changes and updates (Current Version: v1.0.0).

## Installation & Running

### Running the Executable (Recommended)
1.  Run `build.bat` to generate the standalone application.
2.  Navigate to the `dist` folder.
3.  Launch `GuestHouseManager.exe`.

### Running from Source
1.  Ensure Python 3.x is installed.
2.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
3.  Run the application:
    ```bash
    python src/app.py
    ```
4.  The application will open in your default web browser at `http://127.0.0.1:5000`.

## Technology Stack

*   **Backend**: Python (Flask, SQLAlchemy)
*   **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
*   **Database**: SQLite
*   **Packaging**: PyInstaller
