
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const isAuthenticated = require('./index').isAuthenticated;

// Use authentication middleware for all room routes
router.use(isAuthenticated);

// GET /rooms - Display all rooms
router.get('/', (req, res) => {
  const sql = `
    SELECT r.room_id, r.room_no, r.capacity, h.hostel_name
    FROM ROOM r
    JOIN HOSTEL h ON r.hostel_id = h.hostel_id
    ORDER BY h.hostel_name, r.room_no;
  `;
  db.all(sql, [], (err, rooms) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    res.render('rooms', { title: 'Rooms', rooms: rooms });
  });
});

// GET /rooms/add - Display form to add a new room
router.get('/add', (req, res) => {
    db.all("SELECT hostel_id, hostel_name FROM HOSTEL", [], (err, hostels) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send("Server error");
        }
        res.render('add-room', { title: 'Add Room', hostels: hostels });
    });
});

// POST /rooms/add - Add a new room
router.post('/add', (req, res) => {
  const { room_no, capacity, hostel_id } = req.body;

  db.checkUniqueRoomNo(hostel_id, room_no, null, (err, row) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    if (row.count > 0) {
      db.all("SELECT hostel_id, hostel_name FROM HOSTEL", [], (err, hostels) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send("Server error");
        }
        return res.render('add-room', {
            title: 'Add Room',
            hostels: hostels,
            error: `Room number ${room_no} already exists in this hostel.`
        });
      });
      return;
    }

    const sql = 'INSERT INTO ROOM (room_no, capacity, hostel_id) VALUES (?, ?, ?)';
    db.run(sql, [room_no, capacity, hostel_id], function(err) {
      if (err) {
        console.error(err.message);
        return res.status(500).send("Server error");
      }
      res.redirect('/rooms');
    });
  });
});

// GET /rooms/edit/:id - Display form to edit a room
router.get('/edit/:id', (req, res) => {
    const roomSql = 'SELECT * FROM ROOM WHERE room_id = ?';
    const hostelSql = 'SELECT hostel_id, hostel_name FROM HOSTEL';
    db.get(roomSql, [req.params.id], (err, room) => {
        if (err) {
            console.error(err.message);
            return res.status(500).send("Server error");
        }
        db.all(hostelSql, [], (err, hostels) => {
            if (err) {
                console.error(err.message);
                return res.status(500).send("Server error");
            }
            res.render('edit-room', { title: 'Edit Room', room: room, hostels: hostels });
        });
    });
});

// POST /rooms/edit/:id - Update a room
router.post('/edit/:id', (req, res) => {
  const roomId = req.params.id;
  const { room_no, capacity, hostel_id: newHostelId } = req.body;

  db.checkUniqueRoomNo(newHostelId, room_no, roomId, (err, row) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    if (row.count > 0) {
      const roomSql = 'SELECT * FROM ROOM WHERE room_id = ?';
      const hostelSql = 'SELECT hostel_id, hostel_name FROM HOSTEL';
      db.get(roomSql, [roomId], (err, room) => {
          if (err) {
              console.error(err.message);
              return res.status(500).send("Server error");
          }
          db.all(hostelSql, [], (err, hostels) => {
              if (err) {
                  console.error(err.message);
                  return res.status(500).send("Server error");
              }
              return res.render('edit-room', {
                  title: 'Edit Room',
                  room: { ...room, room_no, capacity, hostel_id: newHostelId }, // Preserve user input
                  hostels: hostels,
                  error: `Room number ${room_no} already exists in this hostel.`
              });
          });
      });
      return;
    }

    // Update the room details
    const updateRoomSql = `UPDATE ROOM SET room_no = ?, capacity = ?, hostel_id = ? WHERE room_id = ?`;
    db.run(updateRoomSql, [room_no, capacity, newHostelId, roomId], function(err) {
      if (err) {
        console.error(err.message);
        return res.status(500).send("Server error");
      }

      // If the hostel_id has changed, the database triggers will handle the no_of_rooms update.
      res.redirect('/rooms');
    });
  });
});

// GET /rooms/delete/:id - Delete a room
router.get('/delete/:id', (req, res) => {
  const roomId = req.params.id;
  // First, get the hostel_id of the room to be deleted
  db.get('SELECT hostel_id FROM ROOM WHERE room_id = ?', [roomId], (err, room) => {
    if (err) {
      console.error(err.message);
      return res.status(500).send("Server error");
    }
    if (!room) {
      return res.status(404).send("Room not found");
    }

    const hostelId = room.hostel_id;

    // Then, delete the room
    const deleteRoomSql = 'DELETE FROM ROOM WHERE room_id = ?';
    db.run(deleteRoomSql, [roomId], function(err) {
      if (err) {
        console.error(err.message);
        return res.status(500).send("Server error");
      }
      res.redirect('/rooms');
    });
  });
});

module.exports = router;
