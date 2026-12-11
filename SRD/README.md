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

-   **GitHub:** [https://github.com/CampusMakers/CampusMakers](https://github.com/CampusMakers/CampusMakers)

-   **Deployment:** [Link to Live Site](https://campusmakers.defy-shopper-6g.workers.dev/)

- **Final Presentation Slides(added video demo) :** [https://canva.link/sb9szwtlch3fsdi](https://canva.link/sb9szwtlch3fsdi)

-   **Figma:** [https://www.figma.com/design/y5YLApbh2ygDAvooiSEvGw/Untitled?node-id=0-1&t=wTlh3OS3FWgmr8kw-1](https://www.figma.com/design/y5YLApbh2ygDAvooiSEvGw/Untitled?node-id=0-1&t=wTlh3OS3FWgmr8kw-1)

-   **Demo Link:** (https://drive.google.com/file/d/1YgkuCg8-Sy4aUGiRlvPXmdN3aofOYmFB/view?usp=sharing)

**Document History:**

| Last date changed:   | Who:  | What was changed:  |
|---|---|---|
| 09/24/2026  | Jarek  | Added product vision and buyer user stories.  |
| 09/24/2026  | Hunter  | Added project tracker conventions and code style guides to CONTRIBUTING.md  |
| 09/25/2026  | Deekshitha  | Added user stories for a student maker.  |
| 09/25/2026  | Hunter  | Added user stories for site administrator  |
| 09/30/2026  | Deekshitha  | Added the priority design constraints to project-context.md.  |
| 09/30/2026  | Hunter  | Added quality attribute priorities. |
|10/05/2026| Celeste | Added user stories for a local community member. |
|12/07/2026| Hunter | Added deployment link. |
|12/11/2026| Deekshitha | Added the link to Figma - TE3. |
|12/11/2026| Jarek | Added link to The Final Presentation Slides.|
|12/11/2026| Deekshitha| Fixed formatting issues.|
|12/11/2026| Jarek | Added link to the demo.|
| 12/11/2026 | Hunter | Added API endpoints and database schema. |

**Campus Makers**

**Software Requirements Specification (SRS)**

**Course: CSC3100**

**Date: [Submission Date]**

**<u>Table of Contents</u>**

1.  **<u>Introduction ………………………………………………………………………….. [Page #]</u>**

    -   **<u>1.1 Project Purpose</u>**

    -   **<u>1.2 Intended Audience</u>**

    -   **<u>1.3 Project Scope</u>**

2.  **<u>user storeies …………………………………………………………………………. [Page #]</u>**

    -   **<u>2.1 User Features (The "Shall" Statements)</u>**

    -   **<u>2.2 Admin Features</u>**

3.  **<u>Functional Requirements………………………………………………. [Page #]</u>**

4.  **<u>Non-Functional Requirements …………………………………….. [Page #]</u>**

    -   **<u>4.1 Data Integrity & Security</u>**

    -   **<u>4.2 Performance & Usability</u>**

5.  **<u>System Architecture ………………………………………………………. [Page #]</u>**

    -   **<u>5.1 REST API Endpoints</u>**

    -   **<u>5.2 Database Schema (MySQL)</u>**

6.  **<u>User Interface (UI) ……………………………………………………………. [Page #]</u>**

    -   **<u>6.1 Wireframes / Mockups</u>**

7.  **<u>Data Requirements …………………………………………………………… [Page #]</u>**

    -   **<u>7.1 List of persistent data</u>**

8.  **<u>Traceability Matrix ……………………………………………………….. [Page #]</u>**

9.  **<u>Appendices …………………………………………………………………………… [Page #]</u>**


1.  **<u>Introduction</u>**

-   <u>**Problem Statement:** What specific problem are you solving?</u>

-   <u>**Target Audience:** Who are the stakeholders?</u>

-   <u>**scope:** what is the scope of this project?</u>
  
  For college students who want to buy, sell, and discover student-made crafts/products, campus makers is a campus-based online marketplace which connects student creators and buyers within their college. Unlike general online marketplaces, our product focuses on individual campus communities and helps students discover local creators, products, services, and selling events on campus. 

- <u>**Quality Attributes:**</u> Usability and Security

2.  **<u>user stories</u>**

*<u>User stories follow the format: **"As a [Type of User], I want to [Action] so that [Value/Benefit]."**…</u>*

-   <u>**US-01:** Student Maker</u>

-   <u>**US-02:** Buyer</u>

-   <u>**US-03:** Site Administrator</u>

-   <u>**US-04:** Local Community Member</u>

| ID | Requirement | Priority |
|---|---|---|
| US-01.1  | As a student maker, I want to upload my products, pictures, and pricing and collaborate with other makers so that I can get more users and promote my creations.  | 1  |
| US-01.2  | As a student maker, I want to manage my store profile and contact information, so that I can ensure my information is protected and that my customer base has the most up-to-date contact information and store details.  | 2 |
| US-01.3  | As a student maker, I want to set an availability calendar, so my customers know when I am available for services (nails, hair, etc.)    | 2  |
| US-02.1  | As a buyer, I want to browse products/crafts listed by student sellers so that I can discover unique items available within my campus community.  | 2  |
| US-02.2  | As a buyer, I want to search and filter marketplace listing by categories, price, and other relevant topics so that I can quickly find products that match what I am looking for.  | 3 |
| US-02.3  | As a buyer, I want to purchase an item using an available and secure payment method so that I can conveniently buy products from student sellers through Campus Makers.  |  1 |
| US-03.1  | As a site administrator, I want to delete spam/rule-breaking listings to guarantee user safety and integrity.  | 1 |
| US-03.2  | As a site administrator, I want to view site and purchase analytics so future tasks can be optimized for user needs.  |  3 |
| US-03.3  | As a site administrator, I want to edit user account information so incorrect details can be fixed, ensuring site accuracy.  |  3 |
| US-04.1  | As a local community member, I want to create a guest profile using a non-student email address, so I can also participate in and support a growing community of student vendors. | 2 |
| US-04.2  | As a lcoal community member, I want to view the events that are taking place near me, so I can the closest communites that I can support and be able to look for special products or unique services. | 4 |
| US-04.3  | As a local community member, I want to message makers to arrange an exchange of products or a collaboration, so as a community member with my own business or craft/products. | 1 |   

1.  **<u>Functional requirements</u>**

*The system shall…*

**<u>4. Non-Functional Requirements</u>**

-   <u>**Integrity:** handling errors and bad data</u>

-   <u>**Security:** Use better-auth for password hashing and salting. Use a secrets manager for cloud platform credentials.</u>

**<u>[(UML) Entity Relation Diagram](./UML-ERD.svg)</u>**

**<u>5. System Architecture</u>**

| METHOD | ENDPOINT                                                   | DESCRIPTION                                   |
|--------|------------------------------------------------------------|-----------------------------------------------|
| ALL    | /api/auth/*                                                | Handles authentication (Better Auth)          |
| GET    | /api/health                                                | Checks server/database health                 |
| GET    | /api/admin/reports                                         | Lists user reports                            |
| PATCH  | /api/admin/reports/:id                                     | Updates a report's status                     |
| GET    | /api/admin/queue                                           | Lists the moderation queue                    |
| PATCH  | /api/admin/posts/:id/pin                                   | Pins or unpins a post                         |
| PATCH  | /api/admin/:kind/:id                                       | Moderates a resource                          |
| POST   | /api/admin/announcements                                   | Creates an announcement                       |
| GET    | /api/admin/members                                         | Lists members                                 |
| PATCH  | /api/admin/members/:userId                                 | Updates a member's role/status                |
| GET    | /api/appointments/calendar                                 | Gets the user's appointment calendar          |
| GET    | /api/appointments/bookings/mine                            | Lists the user's bookings                     |
| GET    | /api/appointments/bookings/seller/cancelled                | Lists a seller's cancelled bookings           |
| POST   | /api/appointments/:id/book                                 | Books an appointment                          |
| POST   | /api/appointments/bookings/:id/reject                      | Rejects a booking (seller)                    |
| POST   | /api/appointments/bookings/:id/seller-cancel               | Cancels a booking (seller)                    |
| DELETE | /api/appointments/bookings/:id                             | Deletes a booking                             |
| POST   | /api/appointments/bookings/:id/cancel                      | Cancels a booking (buyer)                     |
| POST   | /api/appointments/bookings/:id/reschedule                  | Reschedules a booking                         |
| POST   | /api/appointments/bookings/:id/respond                     | Accepts or declines a reschedule              |
| GET    | /api/appointments/seller/:username/overview                | Gets a seller's appointment overview          |
| GET    | /api/appointments/seller/:username                         | Lists a seller's appointments                 |
| GET    | /api/appointments                                          | Lists the seller's own appointments           |
| GET    | /api/appointments/preferences                              | Gets appointment preferences                  |
| PUT    | /api/appointments/preferences                              | Updates appointment preferences               |
| POST   | /api/appointments                                          | Creates an appointment slot                   |
| PATCH  | /api/appointments/:id                                      | Updates an appointment slot                   |
| GET    | /api/notifications                                         | Lists notifications                           |
| GET    | /api/users                                                 | Lists/searches users                          |
| GET    | /api/users/me                                              | Gets the current user's profile               |
| PATCH  | /api/users/me                                              | Updates a profile                             |
| DELETE | /api/users/me                                              | Deletes the current account                   |
| GET    | /api/users/me/access                                       | Gets the current user's permissions           |
| POST   | /api/users/me/reports                                      | Submits a report                              |
| POST   | /api/users/me/contact                                      | Sends a contact message                       |
| GET    | /api/users/me/comments                                     | Lists the user's comments                     |
| GET    | /api/users/me/seller-comments                              | Lists comments on the seller's items          |
| GET    | /api/users/me/liked-posts                                  | Lists liked posts                             |
| GET    | /api/users/me/ratings                                      | Lists the user's ratings                      |
| GET    | /api/users/me/followed-tags                                | Lists followed tags                           |
| POST   | /api/users/me/followed-tags                                | Follows a tag                                 |
| DELETE | /api/users/me/followed-tags/:tagId                         | Unfollows a tag                               |
| GET    | /api/users/by-id/:userId/connections                       | Lists a user's followers/following            |
| GET    | /api/users/:username                                       | Gets a public profile                         |
| GET    | /api/follows                                               | Lists follows                                 |
| PUT    | /api/follows/:username                                     | Follows a user                                |
| DELETE | /api/follows/:username                                     | Unfollows a user                              |
| GET    | /api/campuses                                              | Lists campuses                                |
| GET    | /api/campuses/:id                                          | Gets a campus                                 |
| PUT    | /api/campuses                                              | Sets the user's campus                        |
| GET    | /api/locations                                             | Lists locations                               |
| GET    | /api/locations/search                                      | Searches locations                            |
| GET    | /api/locations/:id                                         | Gets a location                               |
| POST   | /api/locations                                             | Creates a location                            |
| GET    | /api/stores/:storeId/availability                          | Lists store availability                      |
| POST   | /api/stores/:storeId/availability                          | Adds an availability window                   |
| DELETE | /api/stores/:storeId/availability/:availabilityId          | Removes an availability window                |
| GET    | /api/stores                                                | Lists stores                                  |
| GET    | /api/stores/:id                                            | Gets a store                                  |
| POST   | /api/stores                                                | Creates a new store                           |
| POST   | /api/stores/me/verify-email/request                        | Sends a store email verification code         |
| POST   | /api/stores/me/verify-email/confirm                        | Confirms store email verification             |
| PATCH  | /api/stores/:id                                            | Updates a store                               |
| GET    | /api/categories                                            | Lists categories                              |
| GET    | /api/listings/:listingId/images                            | Lists listing images                          |
| POST   | /api/listings/:listingId/images                            | Adds a listing image                          |
| DELETE | /api/listings/:listingId/images/:imageId                   | Removes a listing image                       |
| GET    | /api/listings/:listingId/activity                          | Gets listing likes/ratings summary            |
| PUT    | /api/listings/:listingId/activity/rating                   | Rates a listing                               |
| PUT    | /api/listings/:listingId/activity/like                     | Likes a listing                               |
| DELETE | /api/listings/:listingId/activity/like                     | Unlikes a listing                             |
| GET    | /api/listings/:listingId/activity/comments                 | Lists listing comments                        |
| POST   | /api/listings/:listingId/activity/comments                 | Adds a listing comment                        |
| DELETE | /api/listings/:listingId/activity/comments/:commentId      | Deletes a listing comment                     |
| GET    | /api/listings                                              | Lists/searches listings                       |
| GET    | /api/listings/:id                                          | Gets a listing                                |
| POST   | /api/listings                                              | Creates a new listing                         |
| PATCH  | /api/listings/:id                                          | Updates a listing                             |
| DELETE | /api/listings/:id                                          | Deletes a listing                             |
| POST   | /api/listings/:id/resubmit                                 | Resubmits a listing for review                |
| GET    | /api/saved-listings                                        | Lists saved listings                          |
| PUT    | /api/saved-listings/:listingId                             | Saves a listing                               |
| DELETE | /api/saved-listings/:listingId                             | Unsaves a listing                             |
| GET    | /api/saved-posts                                           | Lists saved posts                             |
| PUT    | /api/saved-posts/:id                                       | Saves a post                                  |
| DELETE | /api/saved-posts/:id                                       | Unsaves a post                                |
| GET    | /api/saved-folders                                         | Lists saved folders                           |
| POST   | /api/saved-folders                                         | Creates a folder                              |
| DELETE | /api/saved-folders/:id                                     | Deletes a folder                              |
| PUT    | /api/saved-folders/:id/items                               | Adds an item to a folder                      |
| DELETE | /api/saved-folders/:id/items                               | Removes an item from a folder                 |
| GET    | /api/uploads/profile-photos/:ownerId/:fileName             | Serves a profile photo                        |
| GET    | /api/uploads/listing-photos/:ownerId/:fileName             | Serves a listing photo                        |
| GET    | /api/uploads/post-media/:ownerId/:fileName                 | Serves post media                             |
| POST   | /api/uploads/listing-photos                                | Uploads a listing photo                       |
| POST   | /api/uploads                                               | Uploads a file                                |
| DELETE | /api/uploads/*key                                          | Deletes an uploaded file                      |
| PATCH  | /api/orders/:id                                            | Updates order fulfillment status              |
| POST   | /api/orders/:id/handoff                                    | Confirms order handoff                        |
| GET    | /api/orders                                                | Lists orders                                  |
| GET    | /api/orders/:id                                            | Gets an order                                 |
| POST   | /api/orders/:id/cancel                                     | Cancels an order                              |
| POST   | /api/orders                                                | Creates a new order                           |
| GET    | /api/reviews                                               | Lists reviews                                 |
| PUT    | /api/reviews/:orderItemId                                  | Creates or updates a review                   |
| DELETE | /api/reviews/:orderItemId                                  | Deletes a review                              |
| POST   | /api/messages                                              | Sends a message                               |
| DELETE | /api/messages/:id                                          | Deletes a message                             |
| GET    | /api/conversations/unread-count                            | Gets unread message count                     |
| GET    | /api/conversations                                         | Lists conversations                           |
| GET    | /api/conversations/:username                               | Gets a conversation thread                    |
| PUT    | /api/conversations/:username/read                          | Marks a conversation as read                  |
| PUT    | /api/posts/:postId/like                                    | Likes a post                                  |
| DELETE | /api/posts/:postId/like                                    | Unlikes a post                                |
| GET    | /api/posts/:postId/comments                                | Lists post comments                           |
| POST   | /api/posts/:postId/comments                                | Adds a post comment                           |
| DELETE | /api/posts/:postId/comments/:commentId                     | Deletes a post comment                        |
| GET    | /api/posts                                                 | Lists posts                                   |
| GET    | /api/posts/:id                                             | Gets a post                                   |
| GET    | /api/posts/:id/suggestions                                 | Gets suggested related content                |
| POST   | /api/posts                                                 | Creates a new post                            |
| PATCH  | /api/posts/:id                                             | Updates a post                                |
| DELETE | /api/posts/:id                                             | Deletes a post                                |
| POST   | /api/posts/:id/resubmit                                    | Resubmits a post for review                   |
| GET    | /api/tags                                                  | Lists tags                                    |
| GET    | /api/events/:eventId/rsvps                                 | Lists event RSVPs                             |
| PUT    | /api/events/:eventId/rsvps/me                              | RSVPs to an event                             |
| DELETE | /api/events/:eventId/rsvps/me                              | Removes an RSVP                               |
| GET    | /api/events/:eventId/vendors                               | Lists event vendors                           |
| PUT    | /api/events/:eventId/vendors/me                            | Joins an event as a vendor                    |
| DELETE | /api/events/:eventId/vendors/me                            | Leaves an event as a vendor                   |
| GET    | /api/events                                                | Lists events                                  |
| GET    | /api/events/:id                                            | Gets an event                                 |
| POST   | /api/events                                                | Creates a new event                           |
| PATCH  | /api/events/:id                                            | Updates an event                              |
| DELETE | /api/events/:id                                            | Deletes an event                              |
| POST   | /api/events/:id/resubmit                                   | Resubmits an event for review                 |
| GET    | /api/feed                                                  | Gets the personalized feed                    |

**<u>[Database Schema](./schema.sql)</u>**

1.  **<u>User Interface (UI)</u>**

    a.  **<u>5.1 Wireframes / Mockups</u>**

2.  **<u>Data Requirements</u>**

3.  **<u>Traceability Matrix</u>**

4.  **<u>AI Usage & Disclosure (Mandatory)</u>**


## Automated Testing

Our project includes automated unit and API-level system tests
using Node.js's built-in test runner and Supertest.

### Running Tests

1. Install dependencies:
   npm ci

2. Run all automated tests:
   npm test

Tests are also executed through our GitHub Actions workflow
when code is pushed or a pull request is opened.

For testing levels, test cases, setup, limitations, and
TDD/UI testing evidence, see [TESTING.md](TESTING.md).


-   <u>**Model(s) Used:**</u>

-   **<u>prompts used during coding:</u>**
