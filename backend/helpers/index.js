import Client from '../models/Client.js';
// Helper function to find or create a client by normalized name
export const findOrCreateClient = async (clientData) => {
  if (!clientData || !clientData.name) {
    return null;
  }
  const normalizeName = (name) => {
    let tempName = name.toLowerCase();
    tempName = tempName.replace(/[^a-zA-Z0-9\s]/g, ''); // Keep alphanum + space
    tempName = tempName.replace(/\s+/g, '_'); // Collapse spaces to underscore
    return tempName;
  };
  const normalizeClientName = normalizeName(clientData.name);
  let client = await Client.findOne({ normalizedName: normalizeClientName });
  if (!client) {
    client = new Client(clientData);
    await client.save();
  }
  return client;
};

// Parse a DD/MM/YYYY string and return a Date representing that **local calendar date at 12:00 PM UTC**
// This avoids date shifting due to timezone when stored as UTC
export const parseDateOnly = (dateString) => {
  if (!dateString) return null;
  const match = dateString.toString().trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match.map(Number);
  if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) return null;

  // Use UTC noon to anchor the date — prevents DST/timezone from flipping the day
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return isNaN(date.getTime()) ? null : date;
};

// Combine DD/MM/YYYY and time (e.g., "04:30 AM") into a **UTC Date**
// Assumes input date/time is in the **local timezone** (e.g., IST)
export const combineDateTime = (dateString, timeString) => {
  if (!dateString || !timeString) return null;

  const dateMatch = dateString.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!dateMatch) return null;
  const [, day, month, year] = dateMatch.map(Number);

  const time12h = timeString.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const time24h = timeString.trim().match(/^(\d{1,2}):(\d{2})$/);

  let hours, minutes;
  if (time12h) {
    [, hours, minutes] = time12h;
    hours = parseInt(hours, 10);
    minutes = parseInt(minutes, 10);
    const modifier = time12h[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (modifier === 'PM' && hours !== 12) hours += 12;
    if (modifier === 'AM' && hours === 12) hours = 0;
  } else if (time24h) {
    [, hours, minutes] = time24h;
    hours = parseInt(hours, 10);
    minutes = parseInt(minutes, 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  } else {
    return null;
  }

  // Create a Date in **local time**, then convert to UTC
  // JavaScript treats `new Date(y, m, d, h, min)` as **local time**
  const localDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (isNaN(localDateTime.getTime())) return null;

  // Convert local time to UTC by adjusting the timestamp
  // This ensures the UTC value correctly represents the intended local appointment time
  return new Date(localDateTime.getTime() - localDateTime.getTimezoneOffset() * 60000);
};

// Format a Date (stored in UTC) as DD/MM/YYYY using **local time**
export const formatDate = (date) => {
  if (!date) return 'N/A';
  return date.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
};

// Format a Date (stored in UTC) as HH:mm AM/PM using **local time**
export const formatTime = (date) => {
  if (!date) return 'N/A';
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

// Optional: legacy time parser (not used in current flow)
export const parseTime = (timeString) => {
  if (!timeString) return null;
  const match = timeString.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = match[3] ? match[3].toUpperCase() : null;
  if (hours < 0 || hours > 12 || minutes < 0 || minutes > 59) return null;
  if (ampm === 'PM' && hours !== 12) {
    hours += 12;
  } else if (ampm === 'AM' && hours === 12) {
    hours = 0;
  }
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
};