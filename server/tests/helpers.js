const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB } = require('../src/config/db');

let mongod;

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
}

async function stopDb() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDb() {
  const cols = await mongoose.connection.db.collections();
  await Promise.all(cols.map((c) => c.deleteMany({})));
}

// Lucknow centre
const LKO = { lat: 26.8467, lng: 80.9462 };

let counter = 0;
async function registerUser(role = 'donor', overrides = {}) {
  counter += 1;
  const body = {
    name: `Test ${role} ${counter}`,
    email: `${role}${counter}@test.dev`,
    password: 'Passw0rd!',
    role,
    phone: '+91 98765 43210',
    organizationName: role === 'recipient' ? 'Helping Hands NGO' : undefined,
    address: { line1: '1 Test St', city: 'Lucknow', state: 'UP', pincode: '226001' },
    ...LKO,
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { token: res.body.data.token, user: res.body.data.user, password: body.password };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { app, request, startDb, stopDb, clearDb, registerUser, auth, LKO };
