/* JS Logic from previous step, with updates for Shutdown and Room Fields */

document.addEventListener('DOMContentLoaded', () => {
    /* ... Navigation and Modals ... */
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view-section');
    const pageTitle = document.getElementById('page-title');

    // Navigation Helper
    window.navigateTo = (viewId, filter = null) => {
        const navItem = document.querySelector(`.nav-item[data-view="${viewId}"]`);
        if (navItem) {
            navItems.forEach(n => n.classList.remove('active'));
            navItem.classList.add('active');

            views.forEach(v => v.classList.remove('active'));
            document.getElementById(`view-${viewId}`).classList.add('active');
            pageTitle.textContent = navItem.dataset.view.charAt(0).toUpperCase() + navItem.dataset.view.slice(1);

            if (viewId === 'dashboard') loadDashboard();
            if (viewId === 'calendar') loadCalendar(0);
            if (viewId === 'bookings') loadBookings(filter);
            if (viewId === 'rooms') loadRooms();
        }
    };

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            if (item.getAttribute('href') === '/logout') return;
            e.preventDefault();
            const viewId = item.getAttribute('data-view');
            navigateTo(viewId);
        });
    });

    loadDashboard();

    window.closeModals = () => {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('show'));
    }
    document.querySelectorAll('.close-modal').forEach(btn => btn.addEventListener('click', closeModals));

    function loadDashboard() {
        fetch('/api/dashboard')
            .then(res => {
                if (res.redirected) window.location.href = res.url;
                return res.json();
            })
            .then(data => {
                document.getElementById('stat-total-rooms').textContent = data.total_rooms;
                document.getElementById('stat-active-bookings').textContent = data.active_bookings;
                document.getElementById('stat-checkins').textContent = data.check_ins_today;
                document.getElementById('stat-checkouts').textContent = data.check_outs_today;
                document.getElementById('stat-revenue').textContent = '₹' + data.total_revenue;

                // Make tiles clickable
                document.querySelectorAll('.stat-card').forEach(card => card.style.cursor = 'pointer');
            });
    }

    window.showDashboardDetails = (filter) => {
        const container = document.getElementById('dashboard-details-container');
        const title = document.getElementById('dashboard-details-title');
        const tbody = document.getElementById('dashboard-details-body');

        container.style.display = 'block';
        title.textContent = 'Loading...';
        tbody.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';

        // Scroll to details
        container.scrollIntoView({ behavior: 'smooth' });

        fetch('/api/bookings')
            .then(res => res.json())
            .then(bookings => {
                let displayedBookings = bookings;
                let titleText = 'Bookings';

                // explicit local date YYYY-MM-DD
                const d = new Date();
                const year = d.getFullYear();
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                const today = `${year}-${month}-${day}`;

                if (filter === 'active') {
                    displayedBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'checked_in');
                    titleText = 'Active Bookings';
                } else if (filter === 'checkin_today') {
                    displayedBookings = bookings.filter(b => b.check_in === today);
                    titleText = "Today's Check-ins";
                } else if (filter === 'checkout_today') {
                    displayedBookings = bookings.filter(b => b.check_out === today);
                    titleText = "Today's Check-outs";
                } else if (filter === 'all') {
                    titleText = "All Bookings (Revenue)";
                }

                title.textContent = titleText;

                if (displayedBookings.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="8">No records found.</td></tr>';
                    return;
                }

                renderBookingsTable(displayedBookings, filter);
            });
    };

    // --- Search & History ---
    function debounce(func, wait) {
        let timeout;
        return function (...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    const searchInput = document.getElementById('dashboard-search');
    if (searchInput) {
        searchInput.addEventListener('input', debounce((e) => {
            const query = e.target.value.trim();
            if (query) {
                window.searchBookings(query, true); // true for silent mode (no alert)
            } else {
                // Clear/Hide results if empty
                document.getElementById('dashboard-details-container').style.display = 'none';
            }
        }, 300));
    }

    window.searchBookings = (query, silent = false) => {
        if (!query) {
            if (!silent) alert("Please enter a search term.");
            return;
        }

        fetch(`/api/bookings?q=${encodeURIComponent(query)}`)
            .then(res => res.json())
            .then(bookings => {
                const title = document.getElementById('dashboard-details-title');
                title.textContent = `Search Results: "${query}"`;

                const container = document.getElementById('dashboard-details-container');
                container.style.display = 'block';

                // Reuse renderer
                // Note: Ensure renderBookingsTable is defined/accessible (it was renamed to renderMainBookingsTable?? NO wait)
                // The dashboard uses `renderBookingsTable` (which I renamed? NO, I renamed the OTHER one).
                // Let's double check which one I renamed.
                // Step 1321: I renamed `renderBookingsTable` (lines 626+) to `renderMainBookingsTable`.
                // The dashboard one (lines 175+) is STILL `renderBookingsTable`.
                // So calling `renderBookingsTable` here is correct.

                renderBookingsTable(bookings, 'search');

                container.scrollIntoView({ behavior: 'smooth' });
            })
            .catch(err => showMessage('Error', 'Search failed: ' + err.message));
    };

    window.showGuestHistory = (email, name, phone) => {
        const modal = document.getElementById('history-modal');
        const list = document.getElementById('history-list');
        const stats = document.getElementById('history-stats');

        // Reset and Show
        list.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
        modal.style.display = 'block';
        modal.classList.add('active');

        let query = '';
        if (email && email !== 'null' && email !== 'undefined') query += `email=${encodeURIComponent(email)}&`;
        if (phone && phone !== 'null' && phone !== 'undefined') query += `phone=${encodeURIComponent(phone)}&`;
        if (name) query += `name=${encodeURIComponent(name)}`;

        fetch(`/api/guests/history?${query}`)
            .then(res => res.json())
            .then(data => {
                // Update Stats
                stats.innerHTML = `
                    <div><strong>Guest:</strong> ${name}</div>
                    <div><strong>Total Stays:</strong> ${data.stats.total_stays}</div>
                    <div><strong>Total Spent:</strong> ₹${data.stats.total_spent}</div>
                `;

                if (data.bookings.length === 0) {
                    list.innerHTML = '<tr><td colspan="4">No history found.</td></tr>';
                    return;
                }

                list.innerHTML = data.bookings.map(b => `
                    <tr>
                        <td>${b.room_number}</td>
                        <td>${b.check_in} to ${b.check_out}</td>
                        <td><span class="status-badge status-${b.status}">${b.status}</span></td>
                        <td>${b.payment_status}</td>
                    </tr>
                `).join('');
            })
            .catch(err => {
                list.innerHTML = '<tr><td colspan="4">Error loading history</td></tr>';
                console.error(err);
            });
    };

    // Shared Renderer
    function renderBookingsTable(bookings, filter) {
        const tbody = document.getElementById('dashboard-details-body');
        if (bookings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8">No records found.</td></tr>';
            return;
        }

        tbody.innerHTML = bookings.map(b => {
            const isPaid = b.payment_status === 'paid';
            const paymentBadge = isPaid ?
                `<span class="status-badge" style="background:#10b981;color:white;">Paid</span>` :
                `<span class="status-badge" style="background:#f59e0b;color:white;">Pending</span>`;

            const paymentAction = isPaid ?
                `<button class="btn-primary btn-sm" style="background-color: #6b7280;" onclick="updatePaymentStatus(${b.id}, 'pending')">Un-Pay</button>` :
                `<button class="btn-primary btn-sm" style="background-color: #10b981;" onclick="updatePaymentStatus(${b.id}, 'paid')">Received</button>`;

            let statusAction = '';
            let keysAction = '';

            // Logic for Status Button
            if (filter === 'checkout_today') {
                if (b.status === 'confirmed' || b.status === 'checked_in') {
                    statusAction = `<button class="btn-primary btn-sm" style="background-color: #f59e0b;" onclick="updateBookingStatus(${b.id}, 'checked_out')">Check Out</button>`;
                } else if (b.status === 'checked_out') {
                    statusAction = `<span style="color:#666; font-size: 0.9em;">Completed</span>`;
                }

                // Keys Action (Only for checkouts)
                const keysReturned = b.keys_returned;
                keysAction = keysReturned ?
                    `<button class="btn-primary btn-sm" style="background-color: #6b7280;" onclick="updateKeysStatus(${b.id}, false)">Keys: Yes</button>` :
                    `<button class="btn-primary btn-sm" style="background-color: #ef4444;" onclick="updateKeysStatus(${b.id}, true)">Keys: No</button>`;

            } else {
                // Standard logic for other views OR Search
                if (b.status === 'confirmed') {
                    statusAction = `<button class="btn-primary btn-sm" style="background-color: #10b981;" onclick="updateBookingStatus(${b.id}, 'checked_in')">Check In</button>`;
                } else if (b.status === 'checked_in') {
                    statusAction = `<button class="btn-primary btn-sm" style="background-color: #f59e0b;" onclick="updateBookingStatus(${b.id}, 'checked_out')">Check Out</button>`;
                } else if (b.status === 'checked_out') {
                    statusAction = `<span style="color:#666; font-size: 0.9em;">Completed</span>`;
                    // Optional: Allow keys toggle in search too if needed
                    if (filter === 'search') {
                        keysAction = b.keys_returned ?
                            `<button class="btn-primary btn-sm" style="background-color: #6b7280;" onclick="updateKeysStatus(${b.id}, false)">Keys: Yes</button>` :
                            `<button class="btn-primary btn-sm" style="background-color: #ef4444;" onclick="updateKeysStatus(${b.id}, true)">Keys: No</button>`;
                    }
                }
            }

            return `
            <tr>
                <td>${b.id}</td>
                <td>
                    <a href="#" onclick="showGuestHistory('${b.customer_email || ''}', '${b.customer_name}', '${b.customer_phone || ''}'); return false;" style="color: #2563eb; text-decoration: underline;">
                        ${b.customer_name}
                    </a>
                </td>
                <td>${b.room_number}</td>
                <td>${b.check_in}</td>
                <td>${b.check_out}</td>
                <td><span class="status-badge status-${b.status}">${b.status}</span></td>
                <td>${paymentBadge}</td>
                <td>
                    <div style="display: flex; gap: 5px; flex-wrap: wrap;">
                        ${statusAction}
                        ${keysAction}
                        ${paymentAction}
                    </div>
                </td>
            </tr>
        `}).join('');
    }

    window.updateKeysStatus = (id, returned) => {
        // Optimistic update or simple toggle without confirm?
        // Let's do simple toggle for speed, or confirm if critical?
        // User asked for "collected or not", usually a quick toggle.
        fetch(`/api/bookings/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keys_returned: returned })
        })
            .then(res => {
                if (!res.ok) return res.json().then(e => { throw new Error(e.error) });
                return res.json();
            })
            .then(() => {
                // Refresh
                const container = document.getElementById('dashboard-details-container');
                if (container.style.display !== 'none') {
                    const title = document.getElementById('dashboard-details-title').textContent;
                    let filter = 'all';
                    if (title === "Today's Check-ins") filter = 'checkin_today';
                    if (title === "Today's Check-outs") filter = 'checkout_today';
                    if (title === "Active Bookings") filter = 'active';
                    showDashboardDetails(filter);
                }
            })
            .catch(err => showMessage('Error', err.message));
    };

    window.updateBookingStatus = (id, status) => {
        const action = status === 'checked_in' ? 'Check In' : 'Check Out';

        showConfirm(`Confirm ${action}`, `Are you sure you want to mark this booking as ${status.replace('_', ' ')}?`, () => {
            fetch(`/api/bookings/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: status })
            })
                .then(res => {
                    if (!res.ok) return res.json().then(e => { throw new Error(e.error) });
                    return res.json();
                })
                .then(updatedBooking => {
                    showMessage('Success', `Booking marked as ${status.replace('_', ' ')}`);
                    loadDashboard();

                    // Re-fetch details if visible
                    const container = document.getElementById('dashboard-details-container');
                    if (container.style.display !== 'none') {
                        const title = document.getElementById('dashboard-details-title').textContent;
                        let filter = 'all';
                        if (title === "Today's Check-ins") filter = 'checkin_today';
                        if (title === "Today's Check-outs") filter = 'checkout_today';
                        if (title === "Active Bookings") filter = 'active';
                        showDashboardDetails(filter);
                    }
                })
                .catch(err => showMessage('Error', err.message));
        });
    };

    window.updatePaymentStatus = (id, status) => {
        const action = status === 'paid' ? 'Mark Paid' : 'Mark Unpaid';

        showConfirm(`Confirm Payment`, `Are you sure you want to mark this booking as ${status}?`, () => {
            fetch(`/api/bookings/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payment_status: status })
            })
                .then(res => {
                    if (!res.ok) return res.json().then(e => { throw new Error(e.error) });
                    return res.json();
                })
                .then(updatedBooking => {
                    showMessage('Success', `Payment status updated to ${status}`);
                    loadDashboard();

                    const container = document.getElementById('dashboard-details-container');
                    if (container.style.display !== 'none') {
                        const title = document.getElementById('dashboard-details-title').textContent;
                        let filter = 'all';
                        if (title === "Today's Check-ins") filter = 'checkin_today';
                        if (title === "Today's Check-outs") filter = 'checkout_today';
                        if (title === "Active Bookings") filter = 'active';
                        showDashboardDetails(filter);
                    }
                })
                .catch(err => showMessage('Error', err.message));
        });
    };

    // ... (Shutdown Logic and Calendar Logic remain same) ...

    /* ... Booking Logic ... */
    function loadBookings(filter = null) {
        fetch('/api/bookings')
            .then(res => res.json())
            .then(bookings => {
                let displayedBookings = bookings;

                if (filter) {
                    // explicit local date YYYY-MM-DD
                    const d = new Date();
                    const year = d.getFullYear();
                    const month = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    const today = `${year}-${month}-${day}`;

                    console.log('Filtering Bookings. Filter:', filter, 'Today:', today);

                    if (filter === 'active') {
                        displayedBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'checked_in');
                    } else if (filter === 'checkin_today') {
                        displayedBookings = bookings.filter(b => b.check_in === today);
                    } else if (filter === 'checkout_today') {
                        displayedBookings = bookings.filter(b => b.check_out === today);
                    }
                    console.log('Filtered Count:', displayedBookings.length);
                }

                const tbody = document.getElementById('bookings-table-body');
                tbody.innerHTML = displayedBookings.map(b => `
                    <tr>
                        <td>${b.id}</td>
                        <td>${b.customer_name}</td>
                        <td>${b.room_number}</td>
                        <td>${b.check_in}</td>
                        <td>${b.check_out}</td>
                        <td><span class="status-badge status-${b.status}">${b.status}</span></td>
                        <td>
                            <button class="btn-primary btn-sm" onclick='editBooking(${JSON.stringify(b)})'>Edit</button>
                            <button class="btn-primary btn-sm btn-danger" onclick="deleteBooking(${b.id})">Delete</button>
                        </td>
                    </tr>
                `).join('');

                // Update title to reflect filter
                if (filter) {
                    const titles = {
                        'active': 'Active Bookings',
                        'checkin_today': 'Check-ins Today',
                        'checkout_today': 'Check-outs Today'
                    };
                    document.getElementById('page-title').textContent = titles[filter] || 'Bookings';
                } else {
                    document.getElementById('page-title').textContent = 'Bookings';
                }
            });
    }

    // --- Custom Modal Logic ---
    window.showMessage = (title, message) => {
        document.getElementById('message-modal-title').textContent = title;
        document.getElementById('message-modal-content').textContent = message;
        document.getElementById('message-modal').classList.add('show');
    };

    window.closeMessageModal = () => {
        document.getElementById('message-modal').classList.remove('show');
    };

    let confirmCallback = null;
    window.showConfirm = (title, message, onConfirm) => {
        document.getElementById('confirm-modal-title').textContent = title;
        document.getElementById('confirm-modal-content').textContent = message;
        document.getElementById('confirm-modal').classList.add('show');
        confirmCallback = onConfirm;
    };

    window.closeConfirmModal = () => {
        document.getElementById('confirm-modal').classList.remove('show');
        confirmCallback = null;
    };

    document.getElementById('confirm-modal-btn').addEventListener('click', () => {
        if (confirmCallback) confirmCallback();
        closeConfirmModal();
    });

    // --- Shutdown Logic ---
    // --- Shutdown Logic ---
    window.shutdownServer = () => {
        showConfirm('Stop Server?', 'Are you sure you want to stop the server?', () => {
            fetch('/shutdown', { method: 'POST' })
                .then(() => {
                    // Try to close window (works if opened by script or some browsers)
                    window.close();
                    // Fallback message
                    document.body.innerHTML = '<div style="display:flex;justify-content:center;align-items:center;height:100vh;flex-direction:column;font-family:sans-serif;"><h1>Server Stopped</h1><p>You can close this window now.</p></div>';
                })
                .catch(() => {
                    // Even if fetch fails (server died early), assume stopped
                    window.close();
                    document.body.innerHTML = '<div style="display:flex;justify-content:center;align-items:center;height:100vh;flex-direction:column;font-family:sans-serif;"><h1>Server Stopped</h1><p>You can close this window now.</p></div>';
                });
        });
    }


    /* ... Calendar Logic ... */
    let calendarStartDate = new Date();
    window.loadCalendar = (offsetDays) => {
        calendarStartDate.setDate(calendarStartDate.getDate() + offsetDays);
        const grid = document.getElementById('calendar-grid');
        const dateRangeTitle = document.getElementById('calendar-date-range');

        Promise.all([
            fetch('/api/rooms').then(r => r.json()),
            fetch('/api/bookings').then(r => r.json())
        ]).then(([rooms, bookings]) => {
            const activeBookings = bookings.filter(b => b.status !== 'cancelled');
            const daysToShow = 14;
            const dates = [];
            for (let i = 0; i < daysToShow; i++) {
                const d = new Date(calendarStartDate);
                d.setDate(d.getDate() + i);
                dates.push(d);
            }

            dateRangeTitle.textContent = `${dates[0].toLocaleDateString()} - ${dates[dates.length - 1].toLocaleDateString()}`;
            grid.style.gridTemplateColumns = `150px repeat(${daysToShow}, 1fr)`;

            let html = `<div class="cal-cell cal-header cal-room-header">Room</div>`;
            dates.forEach(d => {
                html += `<div class="cal-cell cal-header">${d.getDate()}/${d.getMonth() + 1}</div>`;
            });

            rooms.forEach(room => {
                html += `<div class="cal-cell cal-room-header">
                            ${room.number}
                            <div style="font-size:0.7em;color:${room.is_emergency ? 'red' : '#666'}">
                                ${room.is_emergency ? '⚠ EMERGENCY' : room.capacity + ' Pax'}
                            </div>
                         </div>`;

                for (let i = 0; i < dates.length; i++) {
                    const date = dates[i];
                    // Using setHours(12,0,0,0) consistently to avoid timezone issues with midnight
                    const current = new Date(date).setHours(12, 0, 0, 0);

                    const booking = activeBookings.find(b => {
                        const checkIn = new Date(b.check_in).setHours(12, 0, 0, 0);
                        const checkOut = new Date(b.check_out).setHours(12, 0, 0, 0);
                        return b.room_id === room.id &&
                            current >= checkIn &&
                            current < checkOut;
                    });

                    if (booking) {
                        // Calculate span
                        let span = 1;
                        const checkOut = new Date(booking.check_out).setHours(12, 0, 0, 0);

                        // Look ahead to see how many days this booking covers in the current view
                        for (let j = i + 1; j < dates.length; j++) {
                            const nextDate = new Date(dates[j]).setHours(12, 0, 0, 0);
                            if (nextDate < checkOut) {
                                span++;
                            } else {
                                break;
                            }
                        }

                        // Render merged cell with grid-column span
                        html += `<div class="cal-cell" style="grid-column: span ${span}; padding: 4px;">
                                    <div class="booking-pill" title="${booking.customer_name}" onclick='editBooking(${JSON.stringify(booking)})'>
                                        ${booking.customer_name}
                                    </div>
                                 </div>`;

                        // Skip the days we just spanned
                        i += (span - 1);
                    } else {
                        // Click to book
                        const offset = date.getTimezoneOffset();
                        const val = new Date(date.getTime() - (offset * 60 * 1000)).toISOString().split('T')[0];
                        html += `<div class="cal-cell" style="cursor: pointer;" onclick="openBookingModal(${room.id}, '${val}')"></div>`;
                    }
                }
            });

            grid.innerHTML = html;
        });
    }


    /* ... Room Logic ... */
    function loadRooms() {
        fetch('/api/rooms')
            .then(res => res.json())
            .then(rooms => {
                const tbody = document.getElementById('rooms-table-body');
                tbody.innerHTML = '';
                rooms.forEach(room => {
                    const tr = document.createElement('tr');
                    // Add badges
                    const capacityBadge = `<span class="tag tag-capacity">${room.capacity} Pax</span>`;
                    const emergencyBadge = room.is_emergency ? `<span class="tag tag-emergency">Emergency</span>` : '';

                    tr.innerHTML = `
                        <td>${room.number}</td>
                        <td>${room.type}</td>
                        <td>${room.capacity} Person(s)</td>
                        <td>₹${room.price}</td>
                        <td>${capacityBadge} ${emergencyBadge}</td>
                        <td>
                            <button class="btn-primary btn-sm" onclick='editRoom(${JSON.stringify(room)})'>Edit</button>
                            <button class="btn-primary btn-sm btn-danger" onclick="deleteRoom(${room.id})">Delete</button>
                        </td>
                    `;
                    tbody.appendChild(tr);
                });
            });
    }

    window.openRoomModal = () => {
        document.getElementById('room-form').reset();
        document.getElementById('room-id').value = '';
        document.getElementById('room-modal-title').textContent = 'Add Room';
        document.getElementById('room-modal').classList.add('show');
    };

    window.editRoom = (room) => {
        document.getElementById('room-id').value = room.id;
        document.getElementById('room-number').value = room.number;
        document.getElementById('room-type').value = room.type;
        document.getElementById('room-price').value = room.price;
        document.getElementById('room-description').value = room.description;
        document.getElementById('room-capacity').value = room.capacity || 2;
        document.getElementById('room-emergency').checked = room.is_emergency;
        document.getElementById('room-modal-title').textContent = 'Edit Room';
        document.getElementById('room-modal').classList.add('show');
    };

    window.deleteRoom = (id) => {
        showConfirm('Delete Room?', 'Are you sure you want to delete this room?', () => {
            fetch(`/api/rooms/${id}`, { method: 'DELETE' }).then(() => loadRooms());
        });
    };

    document.getElementById('room-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('room-id').value;
        const data = {
            number: document.getElementById('room-number').value,
            type: document.getElementById('room-type').value,
            price: document.getElementById('room-price').value,
            description: document.getElementById('room-description').value,
            capacity: document.getElementById('room-capacity').value,
            is_emergency: document.getElementById('room-emergency').checked
        };

        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/rooms/${id}` : '/api/rooms';

        fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }).then(() => { closeModals(); loadRooms(); });
    });

    /* ... Booking Logic ... */
    let allBookingsData = [];
    let currentSort = { column: 'id', direction: 'desc' };

    window.sortBookings = (column) => {
        if (currentSort.column === column) {
            currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
        } else {
            currentSort.column = column;
            currentSort.direction = 'asc';
        }
        renderMainBookingsTable();
    };

    function renderMainBookingsTable() {
        const tbody = document.getElementById('bookings-table-body');

        // Update Icons
        document.querySelectorAll('#bookings-table-head th i').forEach(i => {
            i.className = 'fas fa-sort';
            i.style.opacity = '0.3';
        });
        const activeHeader = document.querySelector(`th[data-col="${currentSort.column}"] i`);
        if (activeHeader) {
            activeHeader.className = currentSort.direction === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
            activeHeader.style.opacity = '1';
        }

        // Sort Data
        const sorted = [...allBookingsData].sort((a, b) => {
            let valA = a[currentSort.column];
            let valB = b[currentSort.column];

            // Handle ID as number
            if (currentSort.column === 'id') {
                return currentSort.direction === 'asc' ? valA - valB : valB - valA;
            }

            // Handle Dates
            if (currentSort.column.includes('check')) {
                return currentSort.direction === 'asc' ? new Date(valA) - new Date(valB) : new Date(valB) - new Date(valA);
            }

            // Handle Strings
            valA = String(valA || '').toLowerCase();
            valB = String(valB || '').toLowerCase();
            if (valA < valB) return currentSort.direction === 'asc' ? -1 : 1;
            if (valA > valB) return currentSort.direction === 'asc' ? 1 : -1;
            return 0;
        });

        tbody.innerHTML = sorted.map(b => `
            <tr>
                <td>${b.id}</td>
                <td>
                    <a href="#" onclick="showGuestHistory('${b.customer_email || ''}', '${b.customer_name}', '${b.customer_phone || ''}'); return false;" style="color: #2563eb; text-decoration: underline;">
                        ${b.customer_name}
                    </a>
                </td>
                <td>${b.room_number || 'N/A'}</td>
                <td>${b.check_in}</td>
                <td>${b.check_out}</td>
                <td><span class="status-badge status-${b.status}">${b.status}</span></td>
                <td>
                    <button class="btn-primary btn-sm" onclick='editBooking(${JSON.stringify(b)})'>Edit</button>
                    <button class="btn-primary btn-sm btn-danger" onclick="deleteBooking(${b.id})">Delete</button>
                </td>
            </tr>
        `).join('');
    }

    function loadBookings() {
        fetch('/api/bookings')
            .then(res => res.json())
            .then(bookings => {
                allBookingsData = bookings;
                renderMainBookingsTable();
            });
    }

    function loadRoomSelect() {
        return fetch('/api/rooms')
            .then(res => res.json())
            .then(rooms => {
                const select = document.getElementById('booking-room');
                const sortedRooms = rooms.sort((a, b) => a.number.localeCompare(b.number));
                select.innerHTML = sortedRooms.map(r => {
                    const emergencyText = r.is_emergency ? ' (EMERGENCY)' : '';
                    return `<option value="${r.id}" style="${r.is_emergency ? 'color:red' : ''}">${r.number} - ${r.type}${emergencyText}</option>`
                }).join('');
            });
    }

    window.openBookingModal = (roomId = null, dateStr = null) => {
        document.getElementById('booking-form').reset();
        document.getElementById('booking-id').value = '';
        document.getElementById('booking-status-group').style.display = 'none';
        document.getElementById('booking-modal-title').textContent = 'New Booking';

        loadRoomSelect().then(() => {
            const select = document.getElementById('booking-room');
            // Clear selections
            for (let i = 0; i < select.options.length; i++) select.options[i].selected = false;

            if (roomId) {
                for (let i = 0; i < select.options.length; i++) {
                    if (select.options[i].value == roomId) {
                        select.options[i].selected = true;
                        break;
                    }
                }
            }
        });

        if (dateStr) {
            document.getElementById('booking-checkin').value = dateStr;
            const d = new Date(dateStr);
            d.setDate(d.getDate() + 1);
            document.getElementById('booking-checkout').value = d.toISOString().split('T')[0];
        } else {
            const today = new Date().toISOString().split('T')[0];
            document.getElementById('booking-checkin').value = today;
        }

        document.getElementById('booking-modal').classList.add('show');
    };

    window.editBooking = (booking) => {
        Promise.all([
            loadRoomSelect(),
            fetch('/api/bookings').then(r => r.json())
        ]).then(([_, allBookings]) => {
            document.getElementById('booking-id').value = booking.id;
            document.getElementById('booking-name').value = booking.customer_name;
            document.getElementById('booking-email').value = booking.customer_email;
            document.getElementById('booking-phone').value = booking.customer_phone || '';

            // Find related bookings (same customer, same dates)
            const activeBookings = allBookings.filter(b => b.status !== 'cancelled');
            const relatedBookings = activeBookings.filter(b =>
                b.customer_name === booking.customer_name &&
                b.check_in === booking.check_in &&
                b.check_out === booking.check_out &&
                b.status === booking.status
            );

            // Store related IDs (excluding current one) for the backend to know what to update
            const relatedIds = relatedBookings.map(b => b.id).filter(id => id !== booking.id);
            document.getElementById('booking-form').dataset.relatedIds = JSON.stringify(relatedIds);

            // Collect all room IDs from this group
            const allRoomIds = relatedBookings.map(b => b.room_id);

            const select = document.getElementById('booking-room');
            for (let i = 0; i < select.options.length; i++) {
                if (allRoomIds.includes(parseInt(select.options[i].value))) {
                    select.options[i].selected = true;
                } else {
                    select.options[i].selected = false;
                }
            }

            document.getElementById('booking-checkin').value = booking.check_in;
            document.getElementById('booking-checkout').value = booking.check_out;
            document.getElementById('booking-status').value = booking.status;
            document.getElementById('booking-status-group').style.display = 'block';
            document.getElementById('booking-modal-title').textContent = 'Edit Booking';
            document.getElementById('booking-modal').classList.add('show');
        });
    };

    window.deleteBooking = (id) => {
        showConfirm('Cancel Booking?', 'Are you sure you want to cancel this booking?', () => {
            fetch(`/api/bookings/${id}`, { method: 'DELETE' }).then(() => { loadBookings(); loadCalendar(0); });
        });
    };

    document.getElementById('booking-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('booking-id').value;

        const select = document.getElementById('booking-room');
        const selectedRoomIds = Array.from(select.selectedOptions).map(opt => opt.value);

        if (selectedRoomIds.length === 0) {
            showMessage("Attention", "Please select at least one room.");
            return;
        }

        const data = {
            customer_name: document.getElementById('booking-name').value,
            customer_email: document.getElementById('booking-email').value,
            customer_phone: document.getElementById('booking-phone').value,
            check_in: document.getElementById('booking-checkin').value,
            check_out: document.getElementById('booking-checkout').value,
            status: document.getElementById('booking-status').value
        };

        let method = 'POST';
        let url = '/api/bookings';

        if (id) {
            method = 'PUT';
            url = `/api/bookings/${id}`;
            // Include related IDs for batch update
            const relatedIds = JSON.parse(document.getElementById('booking-form').dataset.relatedIds || '[]');
            data.related_booking_ids = relatedIds;
            data.room_ids = selectedRoomIds; // Send ALL selected rooms
        } else {
            data.room_ids = selectedRoomIds;
        }

        fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }).then(res => {
            if (!res.ok) return res.json().then(e => { throw new Error(e.error) });
            closeModals();
            loadBookings();
            // Refresh calendar if active
            if (document.getElementById('view-calendar').classList.contains('active')) loadCalendar(0);
        }).catch(err => showMessage('Error', err.message));
    });
});
