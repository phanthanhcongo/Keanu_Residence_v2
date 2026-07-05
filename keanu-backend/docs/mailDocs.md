Listed directory Keanu_Residence
Listed directory keanu-backend
Listed directory src
Listed directory modules
Searched for "template"
Viewed email.service.ts:1-800
Searched for "private generate.*Html"
Searched for "generate.*EmailHtml"
Searched for "EmailHtml"
Listed directory notifications
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "private generate.*Html"`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "async send.*Email"`
Ran command: `(Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "private generate.*Html").Count`
Ran command: `Get-ChildItem -Path "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend" -Include *.hbs,*.ejs,*.html -Recurse`
Ran command: `Get-ChildItem -Path "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend" -Include *.hbs,*.ejs,*.html -Recurse | Where-Object { $_.FullName -notmatch "node_modules" -and $_.FullName -notmatch "dist" }`
Viewed ghl-email.service.ts:1-173
Viewed notifications.service.ts
Searched for "sendMail|nodemailer"
Ran command: `Get-ChildItem -Path "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src" -Recurse -File | Select-String "nodemailer|sendMail" | Select-Object -Property Filename, LineNumber, Line | Format-Table -AutoSize`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "private generate"`
Viewed email.service.ts:800-850
Ran command: `(Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "const html = \`").Count`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "const html ="`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "private generate.*\("`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "generateEnquiryAdminNotificationHtml"`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "generate.*Html\("`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "async send.*Email\("`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "generateEnquiryAdminNotificationHtml"`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String -Pattern "generateEnquiryAdminNotificationHtml" | Select-Object LineNumber, Line`
Viewed email.service.ts:4490-4520
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "async send.*\("`
Ran command: `Get-Content "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src\modules\notifications\email.service.ts" | Select-String "generate.*Html\("`
Ran command: `Get-ChildItem -Path "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src" -Recurse -File | Select-String "const html = \`" | Select-Object -Property Filename, LineNumber, Line | Format-Table -AutoSize`
Ran command: `Get-ChildItem -Path "c:\Users\thanh\Desktop\PathtechProject\Keanu_Residence\keanu-backend\src" -Recurse -File | Select-String "const html =" | Select-Object -Property Filename, LineNumber, Line | Format-Table -AutoSize`
Viewed sms.service.ts:1-142

Currently, there are **13** email templates in the backend, all of which are managed within the `EmailService` (`keanu-backend/src/modules/notifications/email.service.ts`).

The templates are as follows:

### 1. Structured HTML Templates (12)
These are generated via dedicated methods in `EmailService`:
*   **OTP Verification**: Used for both account registration and password reset codes.
*   **Welcome Home**: Sent to users after successful account verification.
*   **Booking Confirmation**: Sent to customers after a successful reservation.
*   **Admin Sale Notification**: Alerts administrators when a new sale or reservation occurs.
*   **Unit Reserved Alert**: Notification when a specific unit has been reserved.
*   **Payment Reminder**: Automated reminder for pending payments.
*   **Shortlist Deposit Notification**: Sent when a user pays a deposit for their shortlist.
*   **Reservation Form Started**: Sent when a user begins the formal reservation process.
*   **Deposit Received**: Confirmation sent once a deposit payment is verified.
*   **Enquiry Admin Notification**: Sent to the admin team when a new enquiry is received.
*   **Enquiry Confirmation**: Sent to the user to confirm their enquiry was received.
*   **Reservation Expired**: Notification sent when a reservation hold period has ended.

### 2. Development/Inline Templates (1)
*   **SMS OTP Test Email**: An inline HTML template used in development mode to simulate SMS delivery via email (typically viewed in MailHog).

All these templates are hardcoded directly within the `email.service.ts` file as string literals (using TypeScript template strings) to ensure they match the project's premium branding and custom styling.