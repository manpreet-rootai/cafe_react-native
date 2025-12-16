# ☕ Cafe Mobile App - Full Stack Application

A fully functional cafe ordering mobile application built with React Native (Expo) and Node.js/Express backend, featuring four user roles: Customer, Vendor, Delivery Partner, and Admin.

## 🚀 Features

### 👤 User (Customer)
- Register/Login
- Browse menu items with categories and search
- Add items to cart and manage quantities
- Place orders with Stripe payment integration
- Track order status in real-time
- View order history
- Make table reservations
- Leave feedback and ratings
- Earn and redeem loyalty points
- Receive push notifications

### ☕ Vendor (Cafe Staff)
- Login as vendor
- Manage menu items (Create, Read, Update, Delete)
- View and manage incoming orders
- Accept/Reject orders
- Update order status (Preparing → Ready for Delivery)
- Assign delivery partners to orders
- View daily sales and analytics

### 🚴 Delivery Partner
- Login as delivery partner
- View assigned orders
- Update delivery status (Picked Up → On the Way → Delivered)
- Receive notifications for new assignments

### 🧑‍💼 Admin
- Login as admin
- Manage all users, vendors, and delivery partners
- Approve or deactivate accounts
- Manage all menu items globally
- Create and manage offers, coupons, and promotions
- Send push notifications to users
- View comprehensive sales and performance analytics

## 🛠 Tech Stack

### Frontend
- **React Native** with **Expo Go**
- **Redux Toolkit** for state management
- **React Navigation** for routing
- **Axios** for API calls
- **Stripe React Native** for payments
- **Expo Notifications** for push notifications
- **Expo Image Picker** for image uploads
- **Expo Secure Store** for token storage

### Backend
- **Node.js** with **Express.js**
- **MongoDB** with **Mongoose**
- **JWT** for authentication
- **bcryptjs** for password hashing
- **Cloudinary** for image storage
- **Stripe** for payment processing
- **Express Validator** for input validation
- **Multer** for file uploads

## 📁 Project Structure

```
cafe-app/
├── backend/
│   ├── config/
│   │   ├── database.js
│   │   └── cloudinary.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── menuController.js
│   │   ├── orderController.js
│   │   ├── reservationController.js
│   │   ├── feedbackController.js
│   │   └── adminController.js
│   ├── middlewares/
│   │   ├── authMiddleware.js
│   │   ├── roleMiddleware.js
│   │   ├── errorHandler.js
│   │   └── uploadMiddleware.js
│   ├── models/
│   │   ├── User.js
│   │   ├── MenuItem.js
│   │   ├── Order.js
│   │   ├── Reservation.js
│   │   ├── Feedback.js
│   │   └── Offer.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── menuRoutes.js
│   │   ├── orderRoutes.js
│   │   ├── reservationRoutes.js
│   │   ├── feedbackRoutes.js
│   │   └── adminRoutes.js
│   ├── validators/
│   │   ├── authValidator.js
│   │   ├── menuValidator.js
│   │   ├── orderValidator.js
│   │   ├── reservationValidator.js
│   │   └── feedbackValidator.js
│   ├── utils/
│   │   └── cloudinaryUpload.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
└── frontend/
    ├── screens/
    │   ├── auth/
    │   ├── user/
    │   ├── vendor/
    │   ├── delivery/
    │   ├── admin/
    │   └── common/
    ├── navigation/
    ├── redux/
    │   ├── store.js
    │   └── slices/
    ├── config/
    │   └── api.js
    ├── App.js
    ├── package.json
    └── app.json
```

## 🚦 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or MongoDB Atlas)
- Expo CLI (`npm install -g expo-cli`)
- Stripe account
- Cloudinary account

### Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` file:**
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables in `.env`:**
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/cafe-app
   JWT_SECRET=your_super_secret_jwt_key
   JWT_EXPIRE=7d
   CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
   CLOUDINARY_API_KEY=your_cloudinary_api_key
   CLOUDINARY_API_SECRET=your_cloudinary_api_secret
   STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
   STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
   FRONTEND_URL=http://localhost:8081
   ```

5. **Start MongoDB** (if running locally)

6. **Run the backend server:**
   ```bash
   npm run dev
   ```
   Server will run on `http://localhost:5000`

### Frontend Setup

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` file:**
   ```env
   API_BASE_URL=http://localhost:5000/api
   STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
   ```

4. **Start Expo development server:**
   ```bash
   npm start
   ```

5. **Run on device:**
   - Install **Expo Go** app on your iOS/Android device
   - Scan the QR code from the terminal
   - Or press `i` for iOS simulator, `a` for Android emulator

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Menu
- `GET /api/menu` - Get all menu items
- `GET /api/menu/:id` - Get single menu item
- `POST /api/menu` - Create menu item (Vendor/Admin)
- `PUT /api/menu/:id` - Update menu item (Vendor/Admin)
- `DELETE /api/menu/:id` - Delete menu item (Vendor/Admin)

### Orders
- `POST /api/orders` - Create order (User)
- `GET /api/orders` - Get orders (filtered by role)
- `GET /api/orders/:id` - Get single order
- `PATCH /api/orders/:id/status` - Update order status
- `PATCH /api/orders/:id/assign-delivery` - Assign delivery partner
- `POST /api/orders/:id/confirm-payment` - Confirm payment

### Reservations
- `POST /api/reservations` - Create reservation (User)
- `GET /api/reservations` - Get reservations
- `PATCH /api/reservations/:id/status` - Update reservation status (Admin)

### Feedback
- `POST /api/feedback` - Create feedback (User)
- `GET /api/feedback` - Get feedback

### Admin
- `GET /api/admin/dashboard` - Get dashboard stats
- `GET /api/admin/users` - Get all users
- `PATCH /api/admin/users/:id/status` - Update user status
- `POST /api/admin/offers` - Create offer
- `GET /api/admin/offers` - Get all offers
- `GET /api/admin/analytics` - Get analytics

## 🔐 Authentication

All protected routes require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

## 🎨 Default User Roles

When registering, users can specify a role:
- `user` - Customer (default)
- `vendor` - Cafe staff
- `delivery` - Delivery partner
- `admin` - Administrator

## 📱 Testing the App

1. **Create test accounts:**
   - Register as a user
   - Register as a vendor (set role to 'vendor')
   - Register as delivery partner (set role to 'delivery')
   - Register as admin (set role to 'admin')

2. **Test user flow:**
   - Login as user
   - Browse menu
   - Add items to cart
   - Place order
   - Track order

3. **Test vendor flow:**
   - Login as vendor
   - Add menu items
   - View orders
   - Update order status

4. **Test delivery flow:**
   - Login as delivery partner
   - View assigned orders
   - Update delivery status

5. **Test admin flow:**
   - Login as admin
   - Manage users
   - View analytics
   - Create offers

## 🔧 Troubleshooting

### Backend Issues
- Ensure MongoDB is running
- Check `.env` file has all required variables
- Verify port 5000 is not in use

### Frontend Issues
- Clear Expo cache: `expo start -c`
- Reinstall node_modules: `rm -rf node_modules && npm install`
- Check API_BASE_URL in `.env` matches backend URL

### Stripe Integration
- Use test keys from Stripe dashboard
- Ensure payment intent is created before showing payment sheet

### Cloudinary Integration
- Verify Cloudinary credentials in `.env`
- Check image upload limits

## 📝 Notes

- This is a fully functional app with all features implemented
- All API routes are connected and working
- Database models are complete with relationships
- Authentication and authorization are fully implemented
- Payment integration is set up (use test mode for development)
- Image uploads work with Cloudinary
- Push notifications are configured (requires device setup)

## 🚀 Production Deployment

### Backend
- Deploy to Heroku, AWS, or DigitalOcean
- Use MongoDB Atlas for database
- Set production environment variables
- Enable HTTPS

### Frontend
- Build with `expo build:android` or `expo build:ios`
- Or use EAS Build: `eas build --platform android`
- Update API_BASE_URL to production URL

## 📄 License

This project is open source and available for educational purposes.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

**Built with ❤️ using React Native, Node.js, and MongoDB**

