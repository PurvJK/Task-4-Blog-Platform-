# Task 4: Blog Platform

A full-stack blog platform built with React, Express, MongoDB, and JWT authentication.

## Project Overview

This project allows users to:
- create and manage blog posts,
- browse published stories,
- search and filter content,
- like posts,
- leave comments,
- and sign in or register securely.

## Main Functionalities

### 1. User Authentication
- Register a new account
- Login with email and password
- Logout securely
- Access protected routes such as dashboard

<img src="images/1.png" width="250">

### 2. Home Page / Blog Feed
- View featured post on the homepage
- Browse all published posts
- See post author, date, excerpt, tags, and likes
- Navigate to individual post pages

<img src="images/2.png" width="400">

<img src="images/3.png" width="400">

### 3. Search and Filtering
- Search posts by keyword
- Filter by publication status (`published`, `draft`, or `all`)
- Filter posts by tag
- Pagination for multiple pages of posts

### 4. Post Details Page
- Read full article content
- View read time estimate
- Like or unlike a post
- View comments under the post
- Delete comments if allowed

<img src="images/5.png" width="400">

### 5. Dashboard
- Create a new post with title, excerpt, content, tags, cover image, and status
- View all posts created by the logged-in user
- Publish or move a post back to draft
- Delete a post
- Open a post directly from the dashboard

<img src="images/4.png" width="400">

### 6. Comments System
- Logged-in users can post comments
- Users can delete their own comments or comments on their posts

### 7. Responsive Design
- Works well on desktop and mobile screens
- Clean card-based layout for blog posts
- Side-by-side layout for main content and comments/dashboard sections

## Tech Stack

- Frontend: React, Vite, React Router
- Backend: Express.js, Node.js
- Database: MongoDB
- Authentication: JWT
- Styling: Custom CSS

## MongoDB Database 

1. User

<img src="images/6.png" width="400">

2. Post

<img src="images/7.png" width="400">

3. Comment

<img src="images/8.png" width="400">

## Setup Instructions

### 1. Install dependencies

```bash
npm install
```

### 2. Create a `.env` file in the root folder

```bash
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/task4_blog_platform
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Start the application

Run both frontend and backend together:

```bash
npm run dev
```

## Production Build

Build the client:

```bash
npm run build
```

Start the server:

```bash
npm start
```

## API Endpoints

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `PATCH /api/auth/profile`
- `POST /api/auth/logout`
- `GET /api/posts`
- `GET /api/posts/slug/:slug`
- `POST /api/posts`
- `PATCH /api/posts/:id`
- `DELETE /api/posts/:id`
- `POST /api/posts/:id/like`
- `POST /api/posts/:id/comments`
- `DELETE /api/posts/comments/:commentId`

## Notes

- The frontend communicates with the backend through API routes.
- The app stores authentication using a JWT token saved in local storage.
- You can update the screenshots section once you have actual images ready for submission.
