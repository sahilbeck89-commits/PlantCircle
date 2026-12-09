# PlantCircle — Screenshot Index

All 43 screenshots were captured from the live local application (`http://localhost:3000` + `http://127.0.0.1:8000` + Supabase) using Google Chrome via Playwright during automated end-to-end testing on `2026-12-09`.

| Feature | Screenshot | Test Status | Description |
| --- | --- | --- | --- |
| Authentication | [login-page.png](screenshots/01-authentication/login-page.png) | Passed | Initial `/login` page (1440×900) |
| Authentication | [login-validation.png](screenshots/01-authentication/login-validation.png) | Passed | Client-side email validation error on `/login` |
| Authentication | [login-invalid-credentials.png](screenshots/01-authentication/login-invalid-credentials.png) | Passed | Supabase Auth error alert on wrong password |
| Authentication | [login-success-dashboard.png](screenshots/01-authentication/login-success-dashboard.png) | Passed | Redirect to `/dashboard` after successful login |
| Authentication | [signup-page.png](screenshots/01-authentication/signup-page.png) | Passed | Initial `/signup` registration form |
| Authentication | [signup-validation.png](screenshots/01-authentication/signup-validation.png) | Passed | Client-side validation error on empty `/signup` submit |
| Authentication | [logout-success.png](screenshots/01-authentication/logout-success.png) | Passed | Post-logout state after clicking `Sign out` |
| Landing Page | [landing-page.png](screenshots/02-dashboard/landing-page.png) | Passed | Marketing landing page `/` (1440×900) |
| Dashboard | [dashboard-desktop.png](screenshots/02-dashboard/dashboard-desktop.png) | Passed | Authenticated `/dashboard` overview (1440×900) |
| Dashboard | [dashboard-filtered.png](screenshots/02-dashboard/dashboard-filtered.png) | Passed | Dashboard filtered by `Overdue` tab |
| Plant Management | [plants-list.png](screenshots/03-plant-management/plants-list.png) | Passed | Initial `/plants` page |
| Plant Management | [add-plant-form.png](screenshots/03-plant-management/add-plant-form.png) | Passed | Add plant form filled with test data and uploaded PNG |
| Plant Management | [plant-created-successfully.png](screenshots/03-plant-management/plant-created-successfully.png) | Passed | `QA Test Fern` rendered in `/plants` after creation |
| Plant Management | [plant-qr-care-card.png](screenshots/03-plant-management/plant-qr-care-card.png) | Passed | Public QR Care Card `/p/<qr_token>` |
| Plant Management | [plant-qr-watered.png](screenshots/03-plant-management/plant-qr-watered.png) | Passed | Authenticated watering confirmation on QR Care Card |
| Plant Management | [edit-plant-form.png](screenshots/03-plant-management/edit-plant-form.png) | Passed | Inline edit plant form with updated name |
| Plant Management | [plant-updated.png](screenshots/03-plant-management/plant-updated.png) | Passed | `QA Test Fern Updated` persisted in `/plants` |
| Plant Management | [plant-deleted.png](screenshots/03-plant-management/plant-deleted.png) | Passed | `/plants` after deleting test plant |
| Plant Care | [schedules-list.png](screenshots/04-plant-care/schedules-list.png) | Passed | Initial `/schedules` page |
| Plant Care | [add-schedule-form.png](screenshots/04-plant-care/add-schedule-form.png) | Passed | New care schedule form open on `/schedules` |
| Plant Care | [schedule-created.png](screenshots/04-plant-care/schedule-created.png) | Passed | Created watering schedule displayed in `/schedules` |
| Plant Care | [schedule-reminder-toggled.png](screenshots/04-plant-care/schedule-reminder-toggled.png) | Passed | Schedule after toggling reminder notification |
| Plant Care | [schedule-deleted.png](screenshots/04-plant-care/schedule-deleted.png) | Passed | `/schedules` after deleting test schedule |
| Groups | [groups-list.png](screenshots/05-community/groups-list.png) | Passed | Initial `/groups` page |
| Groups | [group-created.png](screenshots/05-community/group-created.png) | Passed | Newly created `QA Botanical Circle` group rendered in `/groups` |
| Community | [community-feed.png](screenshots/05-community/community-feed.png) | Passed | Initial `/community` feed |
| Community | [create-post-form.png](screenshots/05-community/create-post-form.png) | Passed | New post composer filled on `/community` |
| Community | [post-created.png](screenshots/05-community/post-created.png) | Passed | `QA Community Care Tip` visible in feed |
| Community | [post-liked.png](screenshots/05-community/post-liked.png) | Passed | Post after clicking `likes` |
| Community | [post-comments.png](screenshots/05-community/post-comments.png) | Passed | Post expanded with newly added comment |
| Community | [post-deleted.png](screenshots/05-community/post-deleted.png) | Passed | `/community` feed after deleting test post |
| User Profile | [profile-page.png](screenshots/06-user-profile/profile-page.png) | Passed | Initial `/profile` view |
| User Profile | [profile-edit.png](screenshots/06-user-profile/profile-edit.png) | Passed | Profile form edited with avatar upload |
| User Profile | [profile-updated.png](screenshots/06-user-profile/profile-updated.png) | Passed | Saved profile confirmation banner and updated avatar |
| Responsive (Tablet) | [tablet-dashboard.png](screenshots/09-responsive/tablet-dashboard.png) | Passed | `/dashboard` at `768×1024` |
| Responsive (Tablet) | [tablet-plants.png](screenshots/09-responsive/tablet-plants.png) | Passed | `/plants` at `768×1024` |
| Responsive (Mobile) | [mobile-home.png](screenshots/09-responsive/mobile-home.png) | Passed | `/` at `390×844` |
| Responsive (Mobile) | [mobile-dashboard.png](screenshots/09-responsive/mobile-dashboard.png) | Passed | `/dashboard` at `390×844` |
| Responsive (Mobile) | [mobile-plants.png](screenshots/09-responsive/mobile-plants.png) | Passed | `/plants` at `390×844` |
| Responsive (Mobile) | [mobile-community.png](screenshots/09-responsive/mobile-community.png) | Passed | `/community` at `390×844` |
| Responsive (Mobile) | [mobile-profile.png](screenshots/09-responsive/mobile-profile.png) | Passed | `/profile` at `390×844` |
| Error States | [protected-route-unauthenticated.png](screenshots/10-error-states/protected-route-unauthenticated.png) | Passed | Unauthenticated `/dashboard` sign-in guard |
| Error States | [invalid-qr-token.png](screenshots/10-error-states/invalid-qr-token.png) | Passed | `/p/nonexistent_qr_token_999` not-found empty state |

