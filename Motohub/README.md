# MotoHub <img src="https://img.shields.io/badge/version-1.0.0-blue" alt="version 1.0.0">

MotoHub is a **Progressive Web Application (PWA)** developed to support automotive service management operations for auto repair shops, mechanics, and vehicle owners.

It provides a **confidential**, **accessible**, and **community-driven** digital platform where customers, mechanics, and administrators can engage, report, and act efficiently.

<div align="center">
  <img src="src/assets/images/logo.jpeg" alt="MotoHub Logo" width="200"/>
</div>

## Key Features

• **Service Management** – Instantly create and track service reports for customer vehicles. This feature ensures that mechanics can efficiently document work performed, parts used, and recommendations for vehicle maintenance.

• **Parts Request System** – Submit and manage parts inventory requests directly from service reports. The system provides step-by-step approval workflow, answers common questions, and connects mechanics to the right resources without compromising efficiency.

• **Analytics Dashboard** – Access comprehensive analytics and insights on service operations. View statistics on completed services, pending requests, mechanic performance, and inventory levels to make data-driven decisions.

• **Decision Support System (DSS)** – View analytics and insights on reported cases. Helps administrators monitor trends, identify high-demand parts, and make data-driven decisions for inventory management and service improvements.

## Technologies Used

### Frontend

**Language:** JavaScript / TypeScript  
**Framework:** React – Core library for building user interfaces  
**UI:**

- **Ant Design (antd)** – Enterprise-grade UI component library providing modals, forms, tables, and charts
- **Lucide React** – Beautiful icon library for consistent visual design
- **Tailwind CSS** – Utility-first CSS framework for rapid UI development

### Backend & Services

- **Firebase Authentication** – Secure user authentication with email/password and Google OAuth
- **Cloud Firestore** – NoSQL real-time database for storing user data, service reports, and inventory
- **Firebase Hosting** – Fast and secure hosting for production deployment

### Additional Libraries

- **jsPDF & jsPDF-AutoTable** – PDF generation for downloadable service reports
- **Day.js** – Date manipulation and formatting for timestamps
- **Recharts** – Data visualization and charting library
- **React Slick** – Carousel component for promotions
- **Vite PWA Plugin** – Progressive Web App capabilities with offline support

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Firebase account

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/D-reev/Motohub.git
   cd Motohub
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up Firebase**
   - Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password and Google)
   - Create a Firestore database
   - Copy your Firebase config

4. **Configure environment variables**
   
   Create a `.env` file in the root directory:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```

6. **Build for production**
   ```bash
   npm run build
   ```

## User Roles

### Customers
- Add and manage multiple vehicles
- View complete service history with downloadable PDF reports
- Track service requests and their status
- Rate completed services
- Access statistics on total services availed

### Mechanic Heads
- Create and submit service reports
- Request parts from inventory
- View daily work metrics and performance analytics
- Track most-used parts and task completion speed
- Manage assigned customer vehicles

### Administrators
- Approve or reject parts requests with labor cost input
- Monitor system-wide analytics and growth metrics
- Manage users (customers, mechanics, admins)
- Track inventory levels with low stock alerts
- View comprehensive activity logs
- Access Decision Support System for data-driven insights
- Evaluate mechanic and superadmin performance

## Key Capabilities

### Service Tracking
- Complete service lifecycle management from request to completion
- Date received and date released tracking for each vehicle
- Service status monitoring (pending, in-progress, completed)
- Delay reason documentation for pending tasks

### Analytics & Reporting
- Services & Parts Requests Trend charts (Today/Week/Month filters)
- Mechanic and Superadmin performance metrics
- Customer growth tracking with month-over-month comparison
- Inventory optimization suggestions
- Frequently used materials and profitable services analysis

### Security
- Firebase Authentication for secure user access
- Role-based access control (RBAC)
- Protected routes and API endpoints
- Firestore security rules
- Environment variable protection for sensitive credentials

## Progressive Web App

MotoHub includes PWA capabilities:
- Offline functionality
- Install to home screen
- Service worker caching
- Fast load times

## Authors

- **D-reev** - [GitHub Profile](https://github.com/D-reev)

## Support

For support, contact hed-aabellera@smu.edu.ph or open an issue in the GitHub repository.

---

**Built with ❤️ using React and Firebase**
