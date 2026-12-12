# STUDENT PROJECT TEMPLATE

**<u>Campus Makers</u>**

**Software Requirements Specification**

**Instructor:** Lara Nichols-Brown
**Term:** Fall 2026
**Section:** 11

**The Engineering Team:**

1. Sai Deekshitha
2. Celeste
3. Jarek
4. Hunter

**Project Assets:**

- **GitHub:** [https://github.com/CampusMakers/CampusMakers](https://github.com/CampusMakers/CampusMakers)
- **Deployment:** [Link to Live Site](https://campusmakers.defy-shopper-6g.workers.dev/)
- **Final Presentation Slides (with video demo):** [https://canva.link/sb9szwtlch3fsdi](https://canva.link/sb9szwtlch3fsdi)
- **Figma:** [https://www.figma.com/design/y5YLApbh2ygDAvooiSEvGw/Untitled?node-id=0-1&t=wTlh3OS3FWgmr8kw-1](https://www.figma.com/design/y5YLApbh2ygDAvooiSEvGw/Untitled?node-id=0-1&t=wTlh3OS3FWgmr8kw-1)
- **Demo Link:** [https://drive.google.com/file/d/1YgkuCg8-Sy4aUGiRlvPXmdN3aofOYmFB/view?usp=sharing](https://drive.google.com/file/d/1YgkuCg8-Sy4aUGiRlvPXmdN3aofOYmFB/view?usp=sharing)

**Document History:**

| Last date changed | Who | What was changed |
|---|---|---|
| 09/24/2026 | Jarek | Added product vision and buyer user stories. |
| 09/24/2026 | Hunter | Added project tracker conventions and code style guides to CONTRIBUTING.md |
| 09/25/2026 | Deekshitha | Added user stories for a student maker. |
| 09/25/2026 | Hunter | Added user stories for site administrator |
| 09/30/2026 | Deekshitha | Added the priority design constraints to project-context.md. |
| 09/30/2026 | Hunter | Added quality attribute priorities. |
| 10/05/2026 | Celeste | Added user stories for a local community member. |
| 12/07/2026 | Hunter | Added deployment link. |
| 12/11/2026 | Deekshitha | Added the link to Figma - TE3. |
| 12/11/2026 | Jarek | Added link to The Final Presentation Slides. |
| 12/11/2026 | Deekshitha | Fixed formatting issues. |
| 12/11/2026 | Jarek | Added link to the demo. |
| 12/11/2026 | Hunter | Added API endpoints, database schema, and ERD. |

---

**Campus Makers — Software Requirements Specification (SRS)**<br>
**Course:** CSC3100<br>
**Date:** 11 December 2026

## Table of Contents

1. Introduction
   - 1.1 Problem Statement
   - 1.2 Target Audience
   - 1.3 Project Scope
   - 1.4 Quality Attributes
2. User Stories
   - 2.1 Student Maker (US-01)
   - 2.2 Buyer (US-02)
   - 2.3 Site Administrator (US-03)
   - 2.4 Local Community Member (US-04)
3. Functional Requirements
4. Non-Functional Requirements
   - 4.1 Data Integrity & Security
   - 4.2 Performance & Usability
5. System Architecture
   - 5.1 Architecture Overview
   - 5.2 REST API Endpoints
   - 5.3 Database Schema & ERD
6. User Interface (UI)
   - 6.1 Wireframes / Mockups
7. Data Requirements
   - 7.1 List of Persistent Data
8. AI Usage & Disclosure
   - 8.1 Model(s) Used
   - 8.2 Prompts Used During Coding
9. Automated Testing
   - 9.1 Running Tests

---

## 1. Introduction

### 1.1 Problem Statement
Student entrepreneurs often struggle to promote their products and services and reach customers on campus. Relying on social media and word of mouth makes it difficult for buyers to discover student businesses and for sellers to manage orders, communication, and availability. Without a centralized platform, these challenges limit opportunities for student creators to grow.

### 1.2 Target Audience
- **Student makers:** students who sell products or services and need a storefront, listings, and an appointment calendar.
- **Buyers:** students who want to browse, save, and order items from sellers on their campus.
- **Site administrators:** moderators who review reports and content and manage members.
- **Local community members:** non-students who want to support student vendors, attend campus selling events, and contact makers.

### 1.3 Project Scope
For college students who want to buy, sell, and discover student-made crafts/products, Campus Makers is a campus-based online marketplace that connects student creators and buyers within their college. Unlike general online marketplaces, our product focuses on individual campus communities and helps students discover local creators, products, services, and selling events on campus.

### 1.4 Quality Attributes
- **Usability:** The app should feel immediately familiar and usuable to everyone with a phone.
- **Security:** Users share PII, so authentication is handled by the better-auth library.

## 2. User Stories

User stories follow the format: "As a [Type of User], I want to [Action] so that [Value/Benefit]."

### 2.1 Student Maker (US-01)

| ID | Requirement | Priority |
|---|---|---|
| US-01.1 | As a student maker, I want to upload my products, pictures, and pricing and collaborate with other makers so that I can get more users and promote my creations. | 1 |
| US-01.2 | As a student maker, I want to manage my store profile and contact information, so that I can ensure my information is protected and that my customer base has the most up-to-date contact information and store details. | 2 |
| US-01.3 | As a student maker, I want to set an availability calendar, so my customers know when I am available for services (nails, hair, etc.). | 2 |

### 2.2 Buyer (US-02)

| ID | Requirement | Priority |
|---|---|---|
| US-02.1 | As a buyer, I want to browse products/crafts listed by student sellers so that I can discover unique items available within my campus community. | 2 |
| US-02.2 | As a buyer, I want to search and filter marketplace listings by categories, price, and other relevant topics so that I can quickly find products that match what I am looking for. | 3 |
| US-02.3 | As a buyer, I want to purchase an item using an available and secure payment method so that I can conveniently buy products from student sellers through Campus Makers. | 1 |

### 2.3 Site Administrator (US-03)

| ID | Requirement | Priority |
|---|---|---|
| US-03.1 | As a site administrator, I want to delete spam/rule-breaking listings to guarantee user safety and integrity. | 1 |
| US-03.2 | As a site administrator, I want to view site and purchase analytics so future tasks can be optimized for user needs. | 3 |
| US-03.3 | As a site administrator, I want to edit user account information so incorrect details can be fixed, ensuring site accuracy. | 3 |

### 2.4 Local Community Member (US-04)

| ID | Requirement | Priority |
|---|---|---|
| US-04.1 | As a local community member, I want to create a guest profile using a non-student email address, so I can also participate in and support a growing community of student vendors. | 2 |
| US-04.2 | As a local community member, I want to view the events that are taking place near me, so I can find the closest communities to support and look for special products or unique services. | 4 |
| US-04.3 | As a local community member, I want to message makers to arrange an exchange of products or a collaboration, so that I can support student makers and partner with them on my own business or craft. | 1 |

## 3. Functional Requirements

The system shall…

| ID | Requirement | Related User Story |
|---|---|---|
| FR-01 | Allow users to register, sign in, and reset their password, and allow non-student (guest) accounts. | US-04.1 |
| FR-02 | Allow sellers to create and edit a store profile, verify a store email, and list accepted payment methods. | US-01.2 |
| FR-03 | Allow sellers to create, edit, and delete listings with images, price, category, and tags. | US-01.1 |
| FR-04 | Allow users to browse and search listings by keyword, category, price, tag, and campus. | US-02.1, US-02.2 |
| FR-05 | Allow buyers to place, view, and cancel orders using a payment method the seller accepts, and allow sellers to update fulfillment and confirm handoff. | US-02.3 |
| FR-06 | Allow buyers to review purchased items and to like, rate, comment on, and save listings. | US-02.1 |
| FR-07 | Allow sellers to publish availability and appointment slots, and allow buyers to book, cancel, and reschedule appointments. | US-01.3 |
| FR-08 | Allow users to send direct messages and view conversations with unread counts. | US-04.3 |
| FR-09 | Allow users to create posts, follow users and tags, and see a personalized feed. | US-01.1 |
| FR-10 | Allow users to create and view events with locations, RSVP, and join as vendors. | US-04.2 |
| FR-11 | Allow users to report content, and allow admins to review reports, moderate listings, posts, and events, post announcements, and manage member roles and status. | US-03.1, US-03.3 |
| FR-12 | Notify users of status changes such as orders, bookings, and moderation decisions. | US-01.1, US-02.3 |

## 4. Non-Functional Requirements

The non-functional requirements focus on the project's two quality attributes, security and usability, along with data integrity.

### 4.1 Data Integrity & Security
- **Integrity:** All inputs are validated and checked against defined constraints 
- **Security:** Use better-auth for password hashing and salting, sessions, and rate limiting on password resets.

### 4.2 Performance & Usability
- **Performance:** Serves the API and frontend from Cloudflare's edge network
- **Usability:** Provides a responsive layout that works on all major platforms

## 5. System Architecture

### 5.1 Architecture Overview
- **Frontend:** React single-page app built with Vite, using OpenStreetMap for maps.
- **Backend:** Node.js REST API built for Cloudflare workers, and better-auth for authentication.
- **Database:** PostgreSQL hosted on Supabase
- **File storage:** Cloudflare R2 (S3-compatible) holds profile photos, listing photos, and post media.
- **Hosting:** Cloudflare Workers

### 5.2 REST API Endpoints

Moved to [endpoints.md](./endpoints.md)

### 5.3 Database Schema & ERD
- [Database Schema](./schema.sql)
- [(UML) Entity Relationship Diagram](./UML-ERD.svg)

## 6. User Interface (UI)

### 6.1 Wireframes / Mockups
Moved to [Figma design](https://www.figma.com/design/y5YLApbh2ygDAvooiSEvGw/Untitled?node-id=0-1&t=wTlh3OS3FWgmr8kw-1).

## 7. Data Requirements

### 7.1 List of Persistent Data
Users, Stores, Listings, Orders, Posts, Events, Messages

## 8. AI Usage & Disclosure (Mandatory)

### 8.1 Model(s) Used
- OpenAI ChatGPT Sol & Claude Opus 5.5: Used to prompt ideas, assist with coding, debugging, and improving existing features.

### 8.2 Prompts Used During Coding
-"Help design and brainstorm features based on our project's user stories and requirements."
-"Explain Git commands, merge conflicts, and collaborative development workflows."
-"Help troubleshoot deployment and configuration issues."
-"Review our code for potential security, performance, and usability issues."

## 9. Automated Testing

Our project includes automated unit and API-level system tests using Node.js's built-in test runner and Supertest.

### 9.1 Running Tests

1. Install dependencies: `npm ci`
2. Run all automated tests: `npm test`

Tests are also executed through our GitHub Actions workflow when code is pushed or a pull request is opened.

For testing levels, test cases, setup, limitations, and TDD/UI testing evidence, see [TESTING.md](TESTING.md).