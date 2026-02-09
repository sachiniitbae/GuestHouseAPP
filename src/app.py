from flask import Flask, render_template, jsonify, request, redirect, url_for, flash, send_file, make_response
from flask_login import LoginManager, login_user, logout_user, login_required, current_user
from models import db, Room, Booking, User
from datetime import datetime, date, timedelta
import os
import signal
import csv
import io
import openpyxl
import openpyxl.styles

# ... (rest of imports)

# ... (app config)

import sys

# Determine if running as a PyInstaller bundle
if getattr(sys, 'frozen', False):
    # If the application is run as a bundle, the PyInstaller bootloader
    # extends the sys module by a flag frozen=True and sets the app 
    # path into variable _MEIPASS'.
    # However, for the database, we want it to be next to the executable,
    # NOT in the temporary _MEIPASS folder.
    BASE_DIR = os.path.dirname(sys.executable)
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__)
# Use absolute path for DB to avoid confusion
db_path = os.path.join(BASE_DIR, 'guesthouse.db')
app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.secret_key = 'your_secret_key_here' # Change this in production!

db.init_app(app)

# ... (Auth Setup) ...
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))


# --- Shutdown Route ---
# --- Shutdown Route ---
@app.route('/shutdown', methods=['POST'])
@login_required
def shutdown():
    # If frozen (EXE), sys.exit is cleaner
    if getattr(sys, 'frozen', False):
        def kill_me():
            import time
            time.sleep(1) # Give time to return response
            os._exit(0) # Force kill entire process from thread
        
        # Run in thread to allow response to return
        import threading
        threading.Thread(target=kill_me).start()
    else:
        # Dev mode
        os.kill(os.getpid(), signal.SIGINT)
        
    return jsonify({ "success": True, "message": "Server shutting down..." })

# --- Auth Routes ---
@app.route('/login', methods=['GET', 'POST'])
def login():
    if current_user.is_authenticated:
        return redirect(url_for('index'))
    
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        user = User.query.filter_by(username=username).first()
        
        if user and user.check_password(password):
            login_user(user)
            return redirect(url_for('index'))
        else:
            flash('Invalid username or password')
            
    return render_template('login.html')

@app.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('login'))

# --- Main Routes ---
@app.route('/')
@login_required
def index():
    return render_template('index.html')

# --- Dashboard Stats ---
@app.route('/api/dashboard', methods=['GET'])
@login_required
def get_dashboard_stats():
    total_rooms = Room.query.count()
    active_bookings = Booking.query.filter(Booking.status.in_(['confirmed', 'checked_in'])).count()
    today = date.today()
    check_ins_today = Booking.query.filter(Booking.check_in == today, Booking.status.in_(['confirmed', 'checked_in'])).count()
    check_outs_today = Booking.query.filter(Booking.check_out == today, Booking.status.in_(['confirmed', 'checked_in'])).count()
    
    total_revenue = 0 
    all_bookings = Booking.query.filter(Booking.status != 'cancelled').all()
    for b in all_bookings:
        nights = (b.check_out - b.check_in).days
        if b.room:
             total_revenue += b.room.price * nights

    return jsonify({
        'total_rooms': total_rooms,
        'active_bookings': active_bookings,
        'check_ins_today': check_ins_today,
        'check_outs_today': check_outs_today,
        'total_revenue': total_revenue
    })

# --- Room CRUD ---
@app.route('/api/rooms', methods=['GET'])
@login_required
def get_rooms():
    rooms = Room.query.all()
    return jsonify([room.to_dict() for room in rooms])

@app.route('/api/rooms', methods=['POST'])
@login_required
def create_room():
    data = request.json
    try:
        new_room = Room(
            number=data['number'],
            type=data['type'],
            price=data['price'],
            description=data.get('description', ''),
            image_url=data.get('image_url', ''),
            capacity=data.get('capacity', 2),
            is_emergency=data.get('is_emergency', False)
        )
        db.session.add(new_room)
        db.session.commit()
        return jsonify(new_room.to_dict()), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/rooms/<int:id>', methods=['PUT'])
@login_required
def update_room(id):
    room = Room.query.get_or_404(id)
    data = request.json
    try:
        room.number = data.get('number', room.number)
        room.type = data.get('type', room.type)
        room.price = data.get('price', room.price)
        room.description = data.get('description', room.description)
        room.image_url = data.get('image_url', room.image_url)
        room.capacity = data.get('capacity', room.capacity)
        room.is_emergency = data.get('is_emergency', room.is_emergency)
        db.session.commit()
        return jsonify(room.to_dict())
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/rooms/<int:id>', methods=['DELETE'])
@login_required
def delete_room(id):
    room = Room.query.get_or_404(id)
    try:
        db.session.delete(room)
        db.session.commit()
        return jsonify({'message': 'Room deleted'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# --- Booking CRUD ---
@app.route('/api/bookings', methods=['GET'])
@login_required
def get_bookings():
    query = request.args.get('q')
    if query:
        search = f"%{query}%"
        bookings = Booking.query.filter(
            (Booking.customer_name.ilike(search)) |
            (Booking.customer_email.ilike(search))
        ).order_by(Booking.check_in.desc()).all()
    else:
        bookings = Booking.query.order_by(Booking.check_in.desc()).all()
    return jsonify([booking.to_dict() for booking in bookings])

@app.route('/api/admin/export', methods=['GET'])
@login_required
def export_bookings():
    bookings = Booking.query.order_by(Booking.check_in.desc()).all()
    
    # Create Excel Workbook
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Bookings"
    
    # Header
    headers = ['ID', 'Guest Name', 'Email', 'Phone', 'Room', 'Check In', 'Check Out', 'Status', 'Payment', 'Keys Returned']
    ws.append(headers)
    
    # Style Header
    for cell in ws[1]:
        cell.font = openpyxl.styles.Font(bold=True)
    
    # Data
    for b in bookings:
        ws.append([
            b.id, 
            b.customer_name, 
            b.customer_email, 
            b.customer_phone, 
            b.room.number if b.room else 'N/A', # Fixed attribute error
            b.check_in, 
            b.check_out, 
            b.status, 
            b.payment_status,
            'Yes' if b.keys_returned else 'No'
        ])
        
    # Save to memory
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    return send_file(
        output,
        as_attachment=True,
        download_name=f"bookings_export_{date.today()}.xlsx",
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )

@app.route('/api/admin/backup', methods=['GET'])
@login_required
def download_backup():
    # Use the same BASE_DIR logic as defined at startup
    if getattr(sys, 'frozen', False):
        base_dir = os.path.dirname(sys.executable)
    else:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        
    db_path = os.path.join(base_dir, 'guesthouse.db')
    
    if not os.path.exists(db_path):
         # Fallback check (sometimes instance/guesthouse.db in dev)
         instance_db = os.path.join(base_dir, 'instance', 'guesthouse.db')
         if os.path.exists(instance_db):
             db_path = instance_db
    
    try:
        return send_file(db_path, as_attachment=True, download_name=f"guesthouse_backup_{date.today()}.db")
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/guests/history', methods=['GET'])
@login_required
def get_guest_history():
    email = request.args.get('email')
    phone = request.args.get('phone')
    name = request.args.get('name')
    
    if not email and not phone and not name:
        return jsonify({'error': 'Email, Phone, or Name is required'}), 400
    
    query = Booking.query
    
    # Priority: Email > Phone > Name
    if email and email.strip():
        bookings = query.filter_by(customer_email=email).order_by(Booking.check_in.desc()).all()
    elif phone and phone.strip():
        bookings = query.filter_by(customer_phone=phone).order_by(Booking.check_in.desc()).all()
    else:
        # Name match (case insensitive)
        bookings = query.filter(Booking.customer_name.ilike(name)).order_by(Booking.check_in.desc()).all()
    
    # Calculate stats
    total_stays = len(bookings)
    total_spent = 0
    for b in bookings:
        if b.room and b.status != 'cancelled':
            nights = (b.check_out - b.check_in).days
            total_spent += (b.room.price * nights)

    return jsonify({
        'bookings': [booking.to_dict() for booking in bookings],
        'stats': {
            'total_stays': total_stays,
            'total_spent': total_spent
        }
    })

@app.route('/api/bookings', methods=['POST'])
@login_required
def create_booking():
    data = request.json
    try:
        check_in = datetime.strptime(data['check_in'], '%Y-%m-%d').date()
        check_out = datetime.strptime(data['check_out'], '%Y-%m-%d').date()
        
        # Room Validation
        # Support both single room_id (legacy/edit) and list of room_ids
        room_ids = data.get('room_ids', [])
        if 'room_id' in data:
            room_ids.append(data['room_id'])
            
        if not room_ids:
             return jsonify({'error': 'No rooms selected'}), 400

        # Cast all to int to be safe
        try:
            room_ids = [int(r) for r in room_ids]
        except ValueError:
             return jsonify({'error': 'Invalid room ID format'}), 400

        # 1. Validate ALL rooms first
        for r_id in room_ids:
            room = Room.query.get(r_id)
            if not room:
                return jsonify({'error': f'Room ID {r_id} not found'}), 404

            # Check availability
            existing_booking = Booking.query.filter(
                Booking.room_id == r_id,
                Booking.status.in_(['confirmed', 'checked_in']),
                Booking.check_out > check_in, # Overlap logic
                Booking.check_in < check_out
            ).first()

            if existing_booking:
                return jsonify({'error': f'Room {room.number} is not available for these dates'}), 409

        # 2. Create Bookings
        created_bookings = []
        for r_id in room_ids:
            new_booking = Booking(
                customer_name=data['customer_name'],
                customer_email=data.get('customer_email') or "", # Optional
                customer_phone=data.get('customer_phone') or "", # Optional
                room_id=r_id,
                check_in=check_in,
                check_out=check_out,
                status='confirmed'
            )
            db.session.add(new_booking)
            created_bookings.append(new_booking)
            
        db.session.commit()
        return jsonify([b.to_dict() for b in created_bookings]), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@app.route('/api/bookings/<int:id>', methods=['PUT'])
@login_required
def update_booking(id):
    # This is the "primary" booking being edited
    primary_booking = Booking.query.get_or_404(id)
    data = request.json
    
    try:
        # 1. Gather all bookings to be updated
        # The frontend should send 'related_booking_ids' which are other bookings 
        # for the same person/dates that were part of the group
        related_ids = data.get('related_booking_ids', [])
        
        # Security/Validation: Ensure these bookings actually belong to the same person/group if needed
        # For now, we trust the ID list but verify existence
        
        all_booking_ids = [id] + [int(rid) for rid in related_ids]
        existing_bookings = Booking.query.filter(Booking.id.in_(all_booking_ids)).all()
        
        if not existing_bookings:
            return jsonify({'error': 'Booking not found'}), 404

        # 2. Determine target state
        # New Room IDs
        target_room_ids = data.get('room_ids', [])
        # If 'room_id' is passed (legacy single edit), treat as single room target
        if 'room_id' in data and not target_room_ids:
            target_room_ids = [data['room_id']]
            
        target_room_ids = [int(r) for r in target_room_ids]
        
        if not target_room_ids:
             return jsonify({'error': 'No rooms selected'}), 400

        # Common fields for all
        new_status = data.get('status', primary_booking.status)
        new_check_in = datetime.strptime(data['check_in'], '%Y-%m-%d').date() if 'check_in' in data else primary_booking.check_in
        new_check_out = datetime.strptime(data['check_out'], '%Y-%m-%d').date() if 'check_out' in data else primary_booking.check_out
        new_name = data.get('customer_name', primary_booking.customer_name)
        new_email = data.get('customer_email', primary_booking.customer_email)

        # 3. Validate Availability for NEW rooms or changed dates
        # We need to check if the target rooms are available, EXCLUDING the current bookings themselves
        for r_id in target_room_ids:
            # Check availability
            # We exclude 'all_booking_ids' from the conflict check so we don't block ourselves
            conflict = Booking.query.filter(
                Booking.room_id == r_id,
                Booking.id.notin_(all_booking_ids), # critical: don't conflict with self
                Booking.status.in_(['confirmed', 'checked_in']),
                Booking.check_out > new_check_in,
                Booking.check_in < new_check_out
            ).first()

            if conflict:
                room = Room.query.get(r_id)
                return jsonify({'error': f'Room {room.number} is not available for these dates'}), 409

        # 4. Synchronize
        # We have N existing bookings and M target rooms.
        
        # A. Update existing records with new data
        updated_count = 0
        for i in range(len(existing_bookings)):
            if i < len(target_room_ids):
                # Update existing booking 'i' to use room 'i'
                b = existing_bookings[i]
                b.room_id = target_room_ids[i]
                b.check_in = new_check_in
                b.check_out = new_check_out
                b.status = new_status
                b.customer_name = new_name
                b.customer_email = new_email
                updated_count += 1
            else:
                # We have more existing bookings than target rooms -> Delete extra
                db.session.delete(existing_bookings[i])
        
        # B. Create new records if we have more rooms than bookings
        if len(target_room_ids) > len(existing_bookings):
            for i in range(len(existing_bookings), len(target_room_ids)):
                new_booking = Booking(
                    customer_name=new_name,
                    customer_email=new_email,
                    room_id=target_room_ids[i],
                    check_in=new_check_in,
                    check_out=new_check_out,
                    status=new_status
                )
                db.session.add(new_booking)

        db.session.commit()
        return jsonify(primary_booking.to_dict()) # Return primary as success response
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@app.route('/api/bookings/<int:id>/status', methods=['PATCH'])
@login_required
def update_booking_status(id):
    booking = Booking.query.get_or_404(id)
    data = request.json
    status = data.get('status')
    payment_status = data.get('payment_status')
    keys_returned = data.get('keys_returned')
    
    if not status and not payment_status and keys_returned is None:
        return jsonify({'error': 'Status, payment_status, or keys_returned is required'}), 400
        
    try:
        if status:
            booking.status = status
        
        if payment_status:
            booking.payment_status = payment_status

        if keys_returned is not None:
            booking.keys_returned = keys_returned
            
        db.session.commit()
        return jsonify(booking.to_dict())
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400

@app.route('/api/bookings/<int:id>', methods=['DELETE'])
@login_required
def delete_booking(id):
    booking = Booking.query.get_or_404(id)
    try:
        db.session.delete(booking)
        db.session.commit()
        return jsonify({'message': 'Booking deleted'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 400

def seed_database():
    if not User.query.first():
        admin = User(username='admin')
        admin.set_password('admin123')
        db.session.add(admin)
        db.session.commit()
        print("Admin user created (admin/admin123)")

    if not Room.query.first():
        # R-1, R-2, R-3, T-88, T-89, T-93, T-94
        # R-1, R-2, R-3, T-88 are Double Sharing (Capacity 2)
        # R-3 is Emergency Only
        rooms = [
            Room(number='R-1', type='Standard Room', price=1000, description='Comfortable double sharing room.', capacity=2, is_emergency=False),
            Room(number='R-2', type='Standard Room', price=1000, description='Comfortable double sharing room.', capacity=2, is_emergency=False),
            Room(number='R-3', type='Emergency Room', price=1500, description='Reserved for emergency need only.', capacity=2, is_emergency=True),
            Room(number='T-88', type='Standard Room', price=1000, description='Comfortable double sharing room.', capacity=2, is_emergency=False),
            Room(number='T-89', type='Standard Room', price=800, description='Single occupancy room.', capacity=1, is_emergency=False),
            Room(number='T-93', type='Standard Room', price=800, description='Single occupancy room.', capacity=1, is_emergency=False),
            Room(number='T-94', type='Standard Room', price=800, description='Single occupancy room.', capacity=1, is_emergency=False),
        ]
        db.session.add_all(rooms)
        db.session.commit()
        print("Database seeded with new room config!")

if __name__ == '__main__':
    import webbrowser
    import threading

    def open_browser():
        webbrowser.open_new('http://127.0.0.1:5000/')

    with app.app_context():
        db.create_all()
        seed_database()
    
    # Timer to open browser after 1 second to ensure server is running
    # Only run in the main process (not the reloader child process)
    if not os.environ.get("WERKZEUG_RUN_MAIN"):
        threading.Timer(1, open_browser).start()
    app.run(debug=True)
