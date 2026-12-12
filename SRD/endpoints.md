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