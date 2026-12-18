# BookEase | Creator Booking Platform

BookEase is a creator booking platform designed to simplify the process of scheduling and managing one-to-one video and voice calls.

It enables creators to build personalized profiles, configure their availability, set service pricing, and manage booking requests through a centralized dashboard. Guests can explore a creator's booking page, select an available time slot, submit a request, and track its status without creating an account.

This project is a local prototype presented under the **Creators.app** brand. It demonstrates both creator-side management and the guest booking experience within a single browser.

---

## Key Features

### Creator Management

- **Profile Management:** Create a personalized profile with a username and profile image.
- **Website Customization:** Configure the booking page's colors, fonts, and visual appearance.
- **Availability Management:** Define weekly schedules, manage breaks, block specific dates, configure time zones, and set booking notice periods.
- **Pricing Configuration:** Set independent pricing for video and voice calls, including free sessions.
- **Booking Management:** Review guest requests, access booking details, accept or decline requests, and cancel upcoming sessions.
- **Call Reminders:** Receive notifications before scheduled calls, snooze reminders, and access the call lobby.
- **Booking History:** Search previous bookings by guest name or booking ID, filter by status, and review attendance.

### Guest Booking Experience

- Access a creator's personalized booking page.
- Choose between video and voice call sessions.
- View available dates and time slots.
- Submit booking requests with personal details and messages.
- Track booking status without registering an account.

### Responsive Experience

- Mobile-friendly layouts and navigation.
- Collapsible navigation menu.
- Touch-friendly dropdowns and interactive controls.
- Keyboard accessibility.

---

## Default Service Pricing

| Service | Duration | Default Price |
|---|---|---|
| Video Call | 30 minutes | ₹1,500 |
| Voice Call | 15 minutes | ₹800 |

Creators can modify service pricing at any time. Setting a service price to ₹0 makes it available free of charge.

---

## Installation & Setup

### Prerequisites

Ensure the following are installed:

- Node.js 22.13 or later
- npm

### Run the Application

Open the project folder in your terminal and execute:

```bash
npm ci
npm run dev
```

Once the development server starts, open the URL provided in the terminal.

Default development URL: http://localhost:5173/

### Demo Credentials

| Credential | Value |
|---|---|
| Email | aanya@example.com |
| Password | Creator@123 |

Alternatively, select **Join as a Creator** to create a new profile.

The core application can be explored without configuring external email or SMS services.

---

## Booking Workflow

The following steps demonstrate the complete booking lifecycle:

1. **Creator Setup:** Sign in and navigate to Bookings → Set up bookings → Set hours & prices.
2. **Availability Configuration:** Define weekly working hours, available slots, and scheduling preferences.
3. **Pricing Configuration:** Set separate prices for video and voice sessions.
4. **Booking Page:** Open Your booking page to access the guest-facing interface.
5. **Booking Request:** Select a service, date, and time, then submit a request with guest details.
6. **Request Management:** Return to the creator dashboard and review the request under Pending.
7. **Booking Confirmation:** Accept the request and verify its status under Booking status.

Unanswered booking requests expire after 48 hours from submission or 2 hours before the scheduled session, whichever occurs first.

Completed sessions are available under Past calls.

Accepting a booking automatically declines overlapping requests.

---

## Application Navigation

The following routes provide direct access to the application's primary interfaces.

| Module | Available Routes |
|---|---|
| Account | [Sign In](http://localhost:5173/#auth) · [Profile](http://localhost:5173/#profile) |
| Website | [Website Editor](http://localhost:5173/#website) · [Creator Page](http://localhost:5173/#creator) |
| Scheduling | [Booking Setup](http://localhost:5173/#booking-setup) · [Availability](http://localhost:5173/#availability) · [Settings](http://localhost:5173/#settings) · [Pricing](http://localhost:5173/#pricing) |
| Bookings | [Guest Booking Page](http://localhost:5173/#booking-page) · [Dashboard](http://localhost:5173/#bookings) · [Call History](http://localhost:5173/#calls) |
| Call Management | [Upcoming Calls](http://localhost:5173/#home) · [Live Call](http://localhost:5173/#live) |

*Note: These routes use Vite's default development port (5173). The development server must be running to access them.*

---

## External Service Integrations

BookEase integrates with Gmail and Twilio for email-based password recovery and SMS verification.

Create a `.env.local` file in the project root, alongside `package.json`, and configure the following environment variables:

```dotenv
GMAIL_USER=
GMAIL_APP_PASSWORD=

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=
```

Configure the credentials for the services you intend to use. Keep all credentials private and restart the application after updating the environment file.

### Gmail – Password Recovery

- Configure the Gmail sender address and Google App Password.
- Run `npm run gmail:check` to verify the connection.
- Use the **Forgot password?** option with a registered email address.

Password recovery links are single-use and expire after 15 minutes.

[Generate a Google App Password](https://myaccount.google.com/apppasswords).

### Twilio – SMS Verification

- Obtain the Account SID and Auth Token from the [Twilio Console](https://console.twilio.com/).
- Add the credentials to `.env.local`.
- Run `npm run twilio:setup`.
- Select **Use Mobile Number** on the login screen.
- Enter a valid 10-digit Indian mobile number.

If the Verify Service SID is not provided, the application attempts automatic lookup.

*Note: SMS verification may incur additional charges.*

---

## Vercel deployment

Deploy the repository root with the Vite preset. The Node functions in `api/email` and `api/otp` serve the same routes as the local Vite middleware.

1. Connect a **private** Vercel Blob store to the project for Production. Vercel supplies `BLOB_READ_WRITE_TOKEN`.
2. Set `BOOKEASE_ORIGIN` to the exact HTTPS origin of the site, without a trailing slash. Add the Gmail and Twilio variables above as server-side secrets.
3. Redeploy and open the configured origin. Use a new account for the hosted site. Local SQLite accounts are separate.

Run `node --test tests/auth.test.mjs` with Node 24 or newer to check the account and OTP flows with simulated providers. These tests do not send email or SMS.

## Demo Scope & Limitations

BookEase is currently implemented as a local prototype. The following limitations apply:

- Creator profiles, website themes, and bookings are maintained within the current browser.
- Email accounts use SQLite locally and private Vercel Blob storage on Vercel. Passwords are stored as salted hashes. Reset links and SMS challenges expire independently of storage cleanup.
- Google and Apple authentication flows are simulated.
- Payment processing and refunds are not connected to a live payment gateway.
- Publishing functionality and live calls are simulated.
- Posts, memberships, and dashboard statistics use sample data.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, CSS |
| Build Tool | Vite |
| Backend | Node.js |
| Database | SQLite |
| Email Integration | Gmail |
| SMS Verification | Twilio |

### Project Structure

| Directory | Description |
|---|---|
| `src/features/` | Account management, creator website, dashboard, availability, bookings, and calls |
| `src/components/` | Shared UI components, controls, and dialogs |
| `src/styles/` | Global styling and animations |
| `src/assets/` | Images and static assets |
| `server/email/` | Email authentication and password recovery |
| `server/otp/` | OTP and SMS verification |

---

## Production Build

Generate the production frontend bundle:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

The email and SMS integrations require the backend server to be running.
