# Task Management API

A RESTful Task Management System API built with **TypeScript**, **Node.js**, **Express**, and **MongoDB**.

## Features

- 🔐 User authentication (JWT)
- ✅ Task CRUD operations
- 👤 User profile management
- 🔔 Notifications (email)
- 🔍 Search
- 📊 Analytics

## Project Structure

```
src/
  app.ts              # Express app configuration
  server.ts           # Server entry point
  config/
    database.ts       # MongoDB connection
    env.ts            # Environment variable loader
  models/
    user.model.ts     # User schema/interface
    task.model.ts     # Task schema/interface
  routes/
    auth.routes.ts    # Authentication routes
    task.routes.ts    # Task routes
    user.routes.ts    # User routes
  middleware/
    auth.middleware.ts   # JWT auth guard
    error.middleware.ts  # Global error handler
  utils/
    logger.ts         # Logging utility
    helpers.ts        # Helper functions
```

## Getting Started

### Prerequisites

- Node.js >= 18
- MongoDB

### Installation

```bash
npm install
cp .env.example .env
# edit .env with your configuration
```

### Running

```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## API Endpoints

| Method | Endpoint            | Description            |
|--------|---------------------|------------------------|
| POST   | /api/auth/register  | Register a new user    |
| POST   | /api/auth/login     | Login                  |
| GET    | /api/tasks          | List tasks             |
| POST   | /api/tasks          | Create task            |
| GET    | /api/users/:id      | Get user profile       |

## License

MIT
