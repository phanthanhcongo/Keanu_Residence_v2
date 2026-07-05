import { Injectable, Logger, Optional, Inject } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import * as fs from 'fs';
import * as path from 'path';
import * as handlebars from 'handlebars';
import { GhlEmailService } from '../integrations/ghl/ghl-email.service';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  /**
   * Register Handlebars partials from the templates/partials directory
   */
  private registerPartials() {
    try {
      const partialsDir = path.join(__dirname, 'templates', 'partials');
      if (fs.existsSync(partialsDir)) {
        const partialFiles = fs.readdirSync(partialsDir);
        partialFiles.forEach(file => {
          if (file.endsWith('.html')) {
            const partialName = path.parse(file).name;
            const partialSource = fs.readFileSync(
              path.join(partialsDir, file),
              'utf-8',
            );
            handlebars.registerPartial(partialName, partialSource);
          }
        });
      }
    } catch (error) {
      this.logger.error('Failed to register email partials:', error);
    }
  }

  /**
   * Render a Handlebars template with data
   */
  private renderTemplate(templateName: string, data: any): string {
    try {
      const templatePath = path.join(
        __dirname,
        'templates',
        `${templateName}.html`,
      );
      if (!fs.existsSync(templatePath)) {
        throw new Error(`Template not found: ${templatePath}`);
      }
      const templateSource = fs.readFileSync(templatePath, 'utf-8');
      const template = handlebars.compile(templateSource);

      return template({
        ...data,
        headerLogoUrl: 'https://res.cloudinary.com/drcyxvlcd/image/upload/v1779964402/Keanu_Primary_Logo_White_tm61y6.png',
        footerLogoUrl: 'https://res.cloudinary.com/drcyxvlcd/image/upload/v1778561564/footer_vngifm.png',
        currentYear: new Date().getFullYear(),
        frontendUrl: process.env.FRONTEND_URL || 'https://sales.keanubali.com',
      });
    } catch (error) {
      this.logger.error(`Failed to render template ${templateName}:`, error);
      throw error;
    }
  }

  /**
   * Returns the CSS gradient used as the header background across all email templates.
   * Deep charcoal-to-olive gradient that matches the Keanu Residences dark branding.
   */
  private getBackgroundImageUrl(): string {
    // Returns a CSS gradient value (used directly in 'background' property)
    return 'linear-gradient(160deg, #1C1E17 0%, #2E3225 50%, #1A1A1A 100%)';
  }

  /**
   * Build full URL for email header images hosted in the ecommerce app
   */
  private getHeaderImageUrl(imageName: string): string {
    const baseUrl = (
      process.env.FRONTEND_URL || 'https://connect.keanuresidences.com'
    ).replace(/\/+$/, '');
    const safeImageName = encodeURIComponent(imageName);
    return `${baseUrl}/images/email_header/${safeImageName}`;
  }

  /**
   * Build full URL for assets hosted in the frontend app
   */
  private getAssetUrl(assetPath: string): string {
    const baseUrl = (
      process.env.FRONTEND_URL || 'https://sales.keanubali.com'
    ).replace(/\/+$/, '');
    
    // Split path and encode each segment, then join with /
    const safePath = assetPath
      .split('/')
      .map(segment => encodeURIComponent(segment))
      .join('/');
      
    return `${baseUrl}/${safePath}`;
  }

  private mapEmailError(error: any): Error {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error(`Email sending failed: ${message}`, error instanceof Error ? error.stack : undefined);
    return new Error('Server error please try again later');
  }

  /**
   * Generate common header HTML for emails
   */


  /**
   * Generate common footer HTML for emails
   */


  /**
   * Generate OTP email HTML template
   */
    private generateOtpEmailHtml(
    otpCode: string,
    userName?: string,
    isPasswordReset: boolean = false,
  ): string {
    return this.renderTemplate('otp', {
      otpCode,
      userName,
      isPasswordReset,
      emailTitle: isPasswordReset
        ? 'Reset <em>Password</em>'
        : 'OTP <em>Verification</em>',
    });
  }

  constructor(
    @Optional()
    @Inject(GhlEmailService)
    private readonly ghlEmailService?: GhlEmailService,
  ) {
    this.registerPartials();

    // In development mode, always use MailHog
    // In production, use real SMTP from environment variables
    const isDevelopment = process.env.NODE_ENV !== 'production';

    // Check if running in Docker (check for Docker hostname or container name)
    const isDocker =
      process.env.DOCKER_ENV === 'true' ||
      process.env.HOSTNAME?.includes('container');
    const smtpHost = isDevelopment
      ? isDocker
        ? 'mailhog'
        : 'localhost' // Use 'mailhog' hostname in Docker, 'localhost' otherwise
      : process.env.SMTP_HOST || 'localhost';

    const smtpPort = isDevelopment
      ? 1025 // MailHog port
      : parseInt(process.env.SMTP_PORT || '587', 10);

    const smtpUser = isDevelopment
      ? '' // MailHog doesn't require auth
      : process.env.SMTP_USER || '';

    const smtpPass = isDevelopment
      ? '' // MailHog doesn't require auth
      : process.env.SMTP_PASS || '';

    this.transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: false, // true for 465, false for other ports
      auth:
        smtpUser && smtpPass
          ? {
              user: smtpUser,
              pass: smtpPass,
            }
          : undefined,
      tls: {
        rejectUnauthorized: false, // Skip SSL verification for MailHog
      },
      // Add timeout and connection pool settings to prevent delays
      connectionTimeout: 5000, // 5 seconds connection timeout
      greetingTimeout: 5000, // 5 seconds greeting timeout
      socketTimeout: 10000, // 10 seconds socket timeout
      pool: true, // Use connection pooling
      maxConnections: 5, // Maximum number of connections in pool
      maxMessages: 100, // Maximum messages per connection
      rateDelta: 1000, // Rate limit: 1 second
      rateLimit: 5, // Maximum 5 messages per rateDelta
    });

    // Verify connection (only log, don't block startup) with timeout
    const verifyTimeout = setTimeout(() => {
      // this.logger.warn(`⚠️ SMTP connection verification timeout after 3 seconds`);
    }, 3000);

    this.transporter.verify((error, success) => {
      clearTimeout(verifyTimeout);
      if (error) {
        // this.logger.warn(`⚠️ SMTP connection verification failed: ${smtpHost}:${smtpPort}. Email sending may fail.`);
        // this.logger.warn(`Error details: ${error.message}`);
      } else {
        // this.logger.log(`✅ Email service initialized successfully with SMTP: ${smtpHost}:${smtpPort} (${isDevelopment ? 'MailHog' : 'Production SMTP'})`);
      }
    });
  }

  /**
   * Helper method to send email via GHL first, then fallback to MailHog
   */
  private async sendEmailWithFallback(
    to: string,
    subject: string,
    html: string,
    text: string,
    from?: string,
    otpCode?: string,
    userName?: string,
  ): Promise<void> {
    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to,
        subject,
        html,
        text,
        from,
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Email sent via GHL Conversations API to ${to}`);
        return;
      } else {
        // this.logger.warn(`⚠️ GHL Conversations API failed, falling back to MailHog for ${to}`);
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: from || process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to,
      subject,
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ OTP email sent to ${to}. MessageId: ${info.messageId}`);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  /**
   * Generate Welcome email HTML template
   */
  private generateWelcomeEmailHtml(userName?: string): string {
    return this.renderTemplate('welcome', {
      userName,
      emailTitle: 'Your Private <em>Access is Confirmed</em>',
    });
  }

  async sendWelcomeEmail(to: string, userName?: string): Promise<void> {
    const html = this.generateWelcomeEmailHtml(userName);
    const text = `
      Hello${userName ? ` ${userName}` : ''},
      
      Welcome to Keanu – your access is confirmed
      
      Your Private Access is Confirmed
      
      Your account has been verified. You now have access to the Keanu private release platform, where you can review the estate, explore residence types, and shortlist preferred residences.
      
      The platform is designed to support private review before selection opens, with access to the masterplan, residence information, project materials, and advisory support.
      
      Next step: Review the masterplan and explore the residences available for private introduction.
      
      Explore the residences: ${process.env.FRONTEND_URL || 'http://localhost:5173'}/explore
      
      All enquiries are handled privately by the Keanu advisory team.
      
      Best regards,
      The Keanu Residences Team
    `;

    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to,
        subject: 'Welcome to Keanu – your access is confirmed',
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Welcome email sent via GHL Conversations API to ${to}`);
        return;
      } else {
        // this.logger.warn(`⚠️ GHL Conversations API failed, falling back to MailHog for ${to}`);
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to,
      subject: 'Welcome to Keanu – your access is confirmed',
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ Welcome email sent to ${to}. MessageId: ${info.messageId}`);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  async sendOtpEmail(
    to: string,
    otpCode: string,
    userName?: string,
  ): Promise<void> {
    const html = this.generateOtpEmailHtml(otpCode, userName, false);
    const text = `
      Hello${userName ? ` ${userName}` : ''},
      
      Thank you for registering with Keanu Residences. To complete your registration, please use the following OTP code:
      
      ${otpCode}
      
      The OTP code is valid for 2 minutes.
      Do not share this code with anyone.
      
      Best regards,
      The Keanu Residences Team
    `;

    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to,
        subject: 'Keanu Residences - Account Verification OTP Code',
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Email sent via GHL Conversations API to ${to}`);
        return;
      } else {
        // this.logger.warn(`⚠️ GHL Conversations API failed, falling back to MailHog for ${to}`);
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to,
      subject: 'Keanu Residences - Account Verification OTP Code',
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ OTP email sent to ${to}. MessageId: ${info.messageId}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`❌ Failed to send OTP email to ${to}: ${errorMessage}`);
      this.logger.warn(`
============================================================
[FAIL-SAFE Fallback] Email delivery failed!
To: ${to}
OTP Code: ${otpCode}
============================================================
      `);
      if (process.env.STRICT_EMAIL === 'true') {
        throw this.mapEmailError(error);
      }
    }
  }

  async sendResetPasswordOtpEmail(
    to: string,
    otpCode: string,
    userName?: string,
  ): Promise<void> {
    const html = this.generateOtpEmailHtml(otpCode, userName, true);
    const text = `
      Hello${userName ? ` ${userName}` : ''},
      
      You have requested to reset your password for your Keanu Residences account. Please use the following OTP code to verify:
      
      ${otpCode}
      
      The OTP code is valid for 2 minutes.
      Do not share this code with anyone.
      
      If you did not request a password reset, please ignore this email.
      
      Best regards,
      The Keanu Residences Team
    `;

    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to,
        subject: 'Keanu Residences - Password Reset OTP Code',
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Reset password OTP email sent via GHL Conversations API to ${to}`);
        return;
      } else {
        // this.logger.warn(`⚠️ GHL Conversations API failed, falling back to MailHog for ${to}`);
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to,
      subject: 'Keanu Residences - Password Reset OTP Code',
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ Reset password OTP email sent to ${to}. MessageId: ${info.messageId}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`❌ Failed to send reset password OTP email to ${to}: ${errorMessage}`);
      this.logger.warn(`
============================================================
[FAIL-SAFE Fallback] Email delivery failed!
To: ${to}
Reset OTP Code: ${otpCode}
============================================================
      `);
      if (process.env.STRICT_EMAIL === 'true') {
        throw this.mapEmailError(error);
      }
    }
  }

  /**
   * Send SMS OTP via email in development mode (for testing with MailHog)
   */
  async sendSmsOtpTestEmail(
    to: string,
    phoneNumber: string,
    otpCode: string,
    smsMessage: string,
    purpose: 'register' | 'reset-password' = 'register',
  ): Promise<void> {
    const backgroundImageUrl = this.getBackgroundImageUrl();
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Montserrat:wght@400&display=swap" rel="stylesheet">
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            background-color: #f5f5f5;
            padding: 20px;
          }
          .email-container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #faf8f5;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          }
          .header {
            background: ${backgroundImageUrl};
            color: white;
            padding: 50px 30px;
            text-align: center;
            position: relative;
          }
          .header-content {
            position: relative;
            z-index: 2;
          }
          .logo {
            width: 60px;
            height: 60px;
            margin: 0 auto 20px;
            background: rgba(255, 255, 255, 0.2);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 32px;
            font-weight: bold;
            border: 2px solid rgba(255, 255, 255, 0.3);
          }
          .brand-name {
            font-size: 20px;
            font-weight: 300;
            margin: 0 0 2px 0;
            line-height: 20px;
            letter-spacing: 0px;
            font-family: 'Cinzel', 'Times New Roman', 'Georgia', serif;
            text-transform: uppercase;
          }
          .brand-subtitle {
            font-size: 38px;
            font-weight: 300;
            font-style: normal;
            margin: 0 0 2px 0;
            line-height: 28px;
            letter-spacing: 0px;
            font-family: 'Cinzel', 'Times New Roman', 'Georgia', serif;
          }
          .tagline {
            font-size: 12px;
            font-weight: 400;
            margin: 0;
            line-height: 16px;
            letter-spacing: 0px;
            opacity: 1;
            font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
          }
          .content {
            background: #faf8f5;
            padding: 40px 30px;
            color: #333;
          }
          .dev-notice {
            background: #fef3c7;
            border-left: 4px solid #f59e0b;
            padding: 15px;
            margin: 0 0 25px 0;
            border-radius: 5px;
            font-size: 13px;
          }
          .info-section {
            margin-bottom: 20px;
          }
          .info-section p {
            font-size: 15px;
            margin-bottom: 8px;
            color: #555;
          }
          .otp-container {
            margin: 30px 0;
          }
          .otp-code {
            background: #faf8f5;
            border: 2px dashed #5A5E4E;
            padding: 25px 20px;
            text-align: center;
            font-size: 36px;
            font-weight: bold;
            color: #5A5E4E;
            letter-spacing: 8px;
            border-radius: 8px;
            margin: 20px 0;
            font-family: 'Courier New', monospace;
          }
          .sms-preview {
            background: #e0f2fe;
            border-left: 4px solid #0284c7;
            padding: 15px;
            margin: 20px 0;
            border-radius: 5px;
            font-family: monospace;
            font-size: 14px;
          }
          .notes {
            margin-top: 30px;
          }
          .notes-title {
            font-weight: bold;
            font-size: 15px;
            margin-bottom: 12px;
            color: #333;
          }
          .notes ul {
            list-style: none;
            padding-left: 0;
          }
          .notes li {
            font-size: 14px;
            margin-bottom: 8px;
            color: #555;
            padding-left: 20px;
            position: relative;
          }
          .notes li::before {
            content: '•';
            position: absolute;
            left: 0;
            color: #5A5E4E;
            font-weight: bold;
            font-size: 18px;
          }
          .footer {
            text-align: center;
            padding: 20px;
            background: #f5f3f0;
            color: #666;
            font-size: 12px;
          }
          @media only screen and (max-width: 600px) {
            .email-container {
              width: 100% !important;
            }
            .header {
              padding: 40px 20px;
            }
            .brand-name {
              font-size: 18px;
              line-height: 18px;
            }
            .brand-subtitle {
              font-size: 32px;
              line-height: 24px;
            }
            .tagline {
              font-size: 11px;
              line-height: 14px;
            }
            .content {
              padding: 30px 20px;
            }
            .otp-code {
              font-size: 28px;
              letter-spacing: 4px;
              padding: 20px 15px;
            }
          }

    
    /* === MOBILE RESPONSIVE INJECTIONS === */
    @media only screen and (max-width: 600px) {
      .email-wrapper { width: 100% !important; } /* DO NOT override max-width or margin: 0 auto! */
      .header, .body, .footer { padding: 30px 20px !important; }
      .headline { font-size: 28px !important; line-height: 1.3 !important; }
      .headline-small { font-size: 22px !important; }
      .otp-box { width: 100% !important; padding: 20px !important; box-sizing: border-box !important; }
      .otp-code { font-size: 36px !important; letter-spacing: 0.15em !important; }
      .detail-box, .action-box, .status-box { padding: 20px !important; }
      .two-col, .two-col-container { display: block !important; width: 100% !important; }
      .col, .col-left, .col-right { display: block !important; width: 100% !important; padding: 0 !important; margin-bottom: 20px !important; }
      .info-grid { display: block !important; }
      .info-item { display: block !important; width: 100% !important; margin-bottom: 15px !important; }
      .button { display: block !important; width: 100% !important; text-align: center !important; }
      .contact-grid { display: block !important; }
      .contact-item { display: block !important; width: 100% !important; margin-bottom: 20px !important; border: none !important; padding: 0 !important; }
      .property-img { height: auto !important; max-width: 100% !important; }
      table.steps { width: 100% !important; }
    }
  </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="header-content">
              <h1 class="brand-name">KEANU</h1>
              <p class="brand-subtitle">Residences</p>
              <p class="tagline">Keramas, Bali — Sunrise Coast Living</p>
            </div>
          </div>
          <div class="content">
            <div class="dev-notice">
              <strong>⚠️ Development Mode:</strong> This is a test email for SMS. In production, SMS will be sent directly to the phone number.
            </div>
            
            <div class="info-section">
              <p><strong>Phone number receiving SMS:</strong> ${phoneNumber}</p>
              <p><strong>Purpose:</strong> ${purpose === 'reset-password' ? 'Password reset' : 'Account verification'}</p>
            </div>
            
            <div class="otp-container">
              <div class="otp-code">${otpCode}</div>
            </div>
            
            <div class="sms-preview">
              <strong>SMS content to be sent:</strong><br>
              ${smsMessage}
            </div>
            
            <div class="notes">
              <p class="notes-title">Note:</p>
              <ul>
                <li>The OTP code is valid for 2 minutes</li>
                <li>Do not share this code with anyone</li>
                <li>In production, SMS will be sent directly to the phone number</li>
              </ul>
            </div>
          </div>
          <div class="footer">
            <p>© 2025 Keanu Residences. Development Mode - SMS Test</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to,
      subject: `[SMS Test] OTP for ${phoneNumber} - Keanu Residences`,
      html,
      text: `
        [SMS Test - Development Mode]
        
        Phone number: ${phoneNumber}
        Purpose: ${purpose === 'reset-password' ? 'Password reset' : 'Account verification'}
        
        OTP Code: ${otpCode}
        
        SMS content to be sent:
        ${smsMessage}
        
        Note: This is a test email for SMS. In production, SMS will be sent directly to the phone number.
      `,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ SMS OTP test email sent to ${to} (for phone: ${phoneNumber}). MessageId: ${info.messageId}`);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  /**
   * Generate Booking Confirmation email HTML template
   */
    private generateBookingConfirmationEmailHtml(
    bookingId: string,
    customerName: string,
    villaName: string,
    address: string,
    reservationDate: string,
    totalAmount: string,
    viewOrderUrl: string,
  ): string {
    const firstName = customerName?.split(' ')[0] || 'Valued Guest';
    return this.renderTemplate('booking-confirmation', {
      bookingId,
      customerName,
      villaName,
      address,
      reservationDate,
      totalAmount,
      viewOrderUrl,
      firstName,
      emailTitle: 'Reservation <em>Confirmed</em>',
      emailSubtitle: 'Luxury Private Retreats · Bali',
    });
  }

  /**
   * Generate Admin Sale Notification email HTML template
   */
    private generateAdminSaleNotificationHtml(
    customerName: string,
    customerEmail: string,
    customerPhone: string,
    villaName: string,
    orderValue: string,
    paymentMethod: string,
    userId: string,
    paymentTransactionId: string,
    reservationId: string,
  ): string {
    const now = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    return this.renderTemplate('admin-sale', {
      customerName,
      customerEmail,
      customerPhone,
      villaName,
      orderValue,
      paymentMethod,
      userId,
      paymentTransactionId,
      reservationId,
      now,
      emailTitle: 'New <em>Sale</em> Alert',
      emailSubtitle: 'Internal Notification',
    });
  }

  /**
   * Send Admin Booking Notification email
   */
  async sendAdminSaleNotificationEmail(
    customerName: string,
    customerEmail: string,
    customerPhone: string | null,
    villaName: string,
    orderValue: number,
    paymentMethod: string,
    userId: string,
    paymentTransactionId: string | null,
    reservationId: string,
  ): Promise<void> {
    // Lấy email admin từ biến môi trường
    const adminEmail = process.env.ADMIN_EMAIL || 'congthomas123@gmail.com';

    // Định dạng tiền tệ (USD)
    const formattedAmount = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(orderValue);

    // Tạo nội dung HTML (Đã loại bỏ adminDashboardUrl)
    const html = this.generateAdminSaleNotificationHtml(
      customerName,
      customerEmail,
      customerPhone || 'N/A',
      villaName,
      formattedAmount,
      paymentMethod,
      userId,
      paymentTransactionId || 'N/A',
      reservationId,
    );

    // Nội dung Text dự phòng (Đã loại bỏ adminDashboardUrl)
    const text = `
      NEW RESIDENCE PURCHASE NOTIFICATION
      
      A new property acquisition has been initiated.
      
      Purchaser Details:
- Name: ${customerName}
- Email: ${customerEmail}
- Phone: ${customerPhone || 'N/A'}
      
      Transaction Details:
- Property: ${villaName}
- Value: ${formattedAmount}
- Payment Method: ${paymentMethod}
- Transaction ID: ${paymentTransactionId || 'N/A'}
- Order ID: ${reservationId}
- Client ID: ${userId}
      
      This is an automated system notification from Keanu Residences Sales Department.
    `;

    const subject = `[SALES ALERT] New Residence Purchase - ${villaName} - ${customerName} `;

    // 1. Gửi qua GHL Conversations API (nếu có)
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: adminEmail,
        subject,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Admin sales notification sent via GHL to ${ adminEmail } `);
        return;
      }
      // this.logger.warn(`⚠️ GHL failed, falling back to SMTP for ${ adminEmail }`);
    }

    // 2. Gửi qua SMTP (Nodemailer/MailHog)
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: adminEmail,
      subject,
      html,
      text,
    };

    try {
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ Admin sales notification sent to ${ adminEmail }.MessageId: ${ info.messageId } `);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  /**
   * Send Booking Confirmation email
   */
  async sendBookingConfirmationEmail(
    reservationId: string,
    customerName: string,
    customerEmail: string,
    villaName: string,
    address: string,
    reservationDate: Date,
    totalAmount: number,
    viewOrderUrl?: string,
  ): Promise<void> {
    // Format reservation date
    const formattedDate = reservationDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    // Format currency
    const formattedAmount = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(totalAmount);

    // Get frontend URL from environment or use default
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const orderDetailsUrl = viewOrderUrl || `${frontendUrl}/reservations`;

    const html = this.generateBookingConfirmationEmailHtml(
      reservationId,
      customerName,
      villaName,
      address,
      formattedDate,
      formattedAmount,
      orderDetailsUrl,
    );

    const text = `
      Hello${customerName ? ` ${customerName}` : ''},
      
      Congratulations! Your booking has been confirmed.
      
      Booking ID: ${reservationId}
      
      Residence Name: ${villaName}
      Address: ${address}
      Reservation Date: ${formattedDate}
      Total Amount: ${formattedAmount}
      
      View your order details: ${orderDetailsUrl}
      
      Best regards,
      The Keanu Residences Team
      
      Contact Us:
      Email: info@keanuresidences.com
      Phone: +62 819-5960-0007
      
      Cancellation Policy: Cancellations made within 48 hours of booking are eligible for a full refund. After this period, cancellation fees may apply. Please contact us for assistance.
      
      © 2025 Keanu Residences. All rights reserved.
    `;

    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: customerEmail,
        subject: 'Your Residence Booking Confirmation - Keanu Residences',
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Booking confirmation email sent via GHL Conversations API to ${customerEmail}`);
        return;
      } else {
        // this.logger.warn(`⚠️ GHL Conversations API failed, falling back to MailHog for ${customerEmail}`);
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: customerEmail,
      subject: 'Your Residence Booking Confirmation - Keanu Residences',
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ Booking confirmation email sent to ${customerEmail}. MessageId: ${info.messageId}`);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  /**
   * Generate Unit Reserved Alert email HTML template
   */
    private generateUnitReservedAlertEmailHtml(
    userName: string,
    unitNumber: string,
    unitType: string,
    projectName: string,
    projectLocation: string,
    viewUnitsUrl?: string,
  ): string {
    const greeting = userName ? `Hello ${userName},` : 'Hello,';
    const whatsappUrl = 'https://wa.me/6281190010008';

    return this.renderTemplate('unit-reserved-alert', {
      userName,
      unitNumber,
      unitType,
      projectName,
      projectLocation,
      viewUnitsUrl,
      greeting,
      whatsappUrl,
      backgroundImageUrl: this.getBackgroundImageUrl(),
      primaryColor: '#b4945a',
      darkColor: '#1a1814',
      emailTitle: 'Residence <em>Alert</em>',
      emailSubtitle: 'A shortlisted residence has been reserved',
    });
  }

    private generatePaymentReminderEmailHtml(
    customerName: string,
    villaName: string,
    reservationId: string,
    amountDue: string,
    dueDate: string,
    paymentUrl: string,
  ): string {
    const firstName = customerName?.split(' ')[0] || 'Valued Guest';

    return this.renderTemplate('payment-reminder', {
      customerName,
      villaName,
      reservationId,
      amountDue,
      dueDate,
      paymentUrl,
      firstName,
      emailTitle: 'Payment <em>Reminder</em>',
      emailSubtitle: 'Luxury Private Retreats · Bali',
    });
  }

  /**
   * Send Unit Reserved Alert email to shortlisted users
   */
  async sendUnitReservedAlertEmail(
    userName: string,
    userEmail: string,
    unitNumber: string,
    unitType: string,
    projectName: string,
    projectLocation: string,
    viewUnitsUrl?: string,
  ): Promise<void> {
    // Get frontend URL from environment or use default
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const unitsUrl = viewUnitsUrl || `${frontendUrl}/explore`;

    const html = this.generateUnitReservedAlertEmailHtml(
      userName,
      unitNumber,
      unitType,
      projectName,
      projectLocation,
      unitsUrl,
    );

    const text = `
      Hello${userName ? ` ${userName}` : ''},
      
      We wanted to inform you that Residence ${unitNumber} from your shortlist has been reserved by another guest.
      
      Residence Details:
      - Residence Number: ${unitNumber}
      - Type: ${unitType}
      - Project: ${projectName}
      - Location: ${projectLocation}
      
      Don't worry! We have many other exceptional residences available that might be perfect for you.
      
      View available residences: ${unitsUrl}
      
      If you have any questions or would like to schedule a viewing, please don't hesitate to contact us.
      
      Best regards,
      The Keanu Residences Team
      
      Contact Us:
      Email: info@keanuresidences.com
      Phone: +62 819-5960-0007
      
      © 2025 Keanu Residences. All rights reserved.
    `;

    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: userEmail,
        subject: `Residence ${unitNumber} Has Been Reserved - Keanu Residences`,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Unit reserved alert email sent via GHL Conversations API to ${userEmail}`);
        return;
      } else {
        this.logger.warn(
          `⚠️ GHL Conversations API failed, falling back to MailHog for ${userEmail}`,
        );
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: userEmail,
      subject: `Residence ${unitNumber} Has Been Reserved - Keanu Residences`,
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ Unit reserved alert email sent to ${userEmail}. MessageId: ${info.messageId}`);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  /**
   * Send Payment Reminder email
   */
  async sendPaymentReminderEmail(
    customerEmail: string,
    customerName: string,
    unitNumber: string,
    depositAmount: number,
    remainingMinutes: number,
    reservationId: string,
  ): Promise<void> {
    const formattedAmount = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(depositAmount);

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const paymentUrl = `${frontendUrl}/payment/${reservationId}`;

    const expiredTime = new Date(
      Date.now() + remainingMinutes * 60000,
    ).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const dueDateStr = `In ${remainingMinutes} Minutes (by ${expiredTime})`;

    const html = this.generatePaymentReminderEmailHtml(
      customerName,
      unitNumber,
      reservationId,
      formattedAmount,
      dueDateStr,
      paymentUrl,
    );

    const text = `
      PAYMENT REMINDER - TIME IS RUNNING OUT
      
      Dear ${customerName},
      
      Your reservation for Residence ${unitNumber} is almost secured, but we need you to complete your payment soon!
      
      TIME REMAINING: ${remainingMinutes} MINUTES
      
      Residence Number: ${unitNumber}
      Deposit Amount: ${formattedAmount}
      
      ⚠️ ACTION REQUIRED:
      If payment is not completed within ${remainingMinutes} minutes, your reservation will expire 
      and the residence will become available to other buyers.
      
      Complete your payment now: ${paymentUrl}
      
      Need assistance? Contact our team via WhatsApp
      
      Best regards,
      The Keanu Residences Team
      
      © 2025 Keanu Residences. All rights reserved.
    `;

    const subject = `⏰ Payment Reminder: ${remainingMinutes} Minutes Left - Residence ${unitNumber}`;

    await this.sendEmailWithFallback(
      customerEmail,
      subject,
      html,
      text,
      process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
    );

    // this.logger.log(`✅ Payment reminder email sent to ${customerEmail} for Unit ${unitNumber}`);
  }

  /**
   * Generate Shortlist Deposit Notification email HTML template
   */
    private generateShortlistDepositNotificationEmailHtml(
    userName: string,
    unitNumber: string,
    unitType: string,
    projectName: string,
  ): string {
    return this.renderTemplate('shortlist-deposit', {
      userName,
      unitNumber,
      unitType,
      projectName,
      greeting: userName ? `Dear ${userName},` : 'Dear Valued Client,',
      whatsappUrl: 'https://wa.me/6281190010008',
      emailTitle: 'Shortlist <em>Alert</em>',
      emailSubtitle: 'A reserved residence in your shortlist',
    });
  }

  /**
   * Send Shortlist Deposit Notification email
   */
  async sendShortlistDepositNotificationEmail(
    userEmail: string,
    userName: string,
    unitNumber: string,
    unitType: string,
    projectName: string,
  ): Promise<void> {
    const html = this.generateShortlistDepositNotificationEmailHtml(
      userName,
      unitNumber,
      unitType,
      projectName,
    );

    const text = `
      SHORTLIST ALERT - RESIDENCE RESERVED
      
      Dear ${userName},
      
      We wanted to inform you that a residence in your shortlist has just been reserved by another buyer.
      
      RESERVED RESIDENCE DETAILS:
      - Residence Number: ${unitNumber}
      - Type: ${unitType}
      - Project: ${projectName}
      
      ⚡ ACT FAST:
      Premium residences are selling quickly! Other residences in your shortlist may also be reserved soon.
      Review your options and secure your dream residence today.
      
      Don't miss out on the remaining available residences. Visit our platform to explore 
      other exceptional properties that match your preferences.
      
      View Available Residences: ${process.env.FRONTEND_URL || 'http://localhost:5173'}/explore
      
      Questions? We're here to help 24/7:
      - WhatsApp: +62 819-5960-0007
      - Email: info@keanuresidences.com
      
      Best regards,
      The Keanu Residences Team
      
      © 2025 Keanu Residences. All rights reserved.
    `;

    const subject = `🏡 Shortlist Alert: Residence ${unitNumber} Has Been Reserved`;

    await this.sendEmailWithFallback(
      userEmail,
      subject,
      html,
      text,
      process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
    );

    // this.logger.log(`✅ Shortlist deposit notification sent to ${userEmail} for Unit ${unitNumber}`);
  }

  /**
   * Send Reservation Form Started email
   */
  async sendReservationFormStartedEmail(
    email: string,
    firstName: string,
    unitName: string,
    reservationLink: string,
  ): Promise<void> {
    const html = this.generateReservationFormStartedEmailHtml(
      firstName,
      unitName,
      reservationLink,
    );

    const text = `
      Your reservation for ${unitName}
      
      Hi ${firstName},
      
      You've started the reservation process for ${unitName}.
      The system now holds the residence temporarily.
      
      There's a limited window - if not completed, the residence automatically becomes visible to all buyers again in around 10 minutes.
      
      You can continue where you left off here:
      ${reservationLink}
      
      If you'd like a consultant to quickly confirm details before completing it, please reach out to us on WhatsApp.
      
      Warm regards,
      Keanu Team
      
      © 2025 Keanu Residences. All rights reserved.
    `;

    const subject = `Your reservation for ${unitName}`;

    // Try GHL Conversations API first
    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: email,
        subject,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });

      if (ghlSuccess) {
        // this.logger.log(`✅ Reservation form started email sent via GHL Conversations API to ${email}`);
        return;
      } else {
        // this.logger.warn(`⚠️ GHL Conversations API failed, falling back to MailHog for ${email}`);
      }
    }

    // Fallback to MailHog/nodemailer
    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: email,
      subject,
      html,
      text,
    };

    try {
      // Add timeout wrapper to prevent hanging
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });

      const info = (await Promise.race([sendPromise, timeoutPromise])) as any;
      // this.logger.log(`✅ Reservation form started email sent to ${email}. MessageId: ${info.messageId}`);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  /**
   * Generate Deposit Received email HTML template
   */
    private generateDepositReceivedEmailHtml(
    firstName: string,
    unitName: string,
    consultantName: string,
    consultantCalendarLink: string,
  ): string {
    const greeting = firstName ? `Hi ${firstName},` : 'Hi there,';
    const consultant = consultantName || 'Keanu Bali';
    const whatsappLink = 'https://wa.me/6281190010008';

    return this.renderTemplate('deposit-received', {
      firstName,
      unitName,
      consultantName,
      consultantCalendarLink,
      greeting,
      consultant,
      whatsappLink,
      emailTitle: 'Deposit <em>Received</em>',
      emailSubtitle: 'Keanu Residences · Bali',
    });
  }

  /**
   * Send Reservation Expired email
   */
  async sendReservationExpiredEmail(
    email: string,
    firstName: string,
    villaName: string,
    reservationId: string,
    reservedOn: string,
    expiredOn: string,
  ): Promise<void> {
    const html = this.generateReservationExpiredEmailHtml(
      firstName,
      villaName,
      reservationId,
      reservedOn,
      expiredOn,
    );

    const text = `Dear ${firstName},

Your reservation (${reservationId}) for ${villaName} has expired as the deposit payment was not completed within the required time window.

If you'd like to re-secure this residence or explore other available residences, please contact us on WhatsApp or visit our website.

Warm regards,
Keanu Residences Team

© 2026 Keanu Residences. All rights reserved.
    `;

    const subject = `Your Reservation Has Expired — Keanu Residences`;

    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: email,
        subject,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });
      if (ghlSuccess) return;
    }

    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: email,
      subject,
      html,
      text,
    };

    try {
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });
      await Promise.race([sendPromise, timeoutPromise]);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  private generateReservationFormStartedEmailHtml(
    firstName: string,
    unitName: string,
    reservationLink: string,
  ): string {
    const greeting = firstName ? `Hi ${firstName},` : 'Hi there,';
    const whatsappUrl = 'https://wa.me/6281190010008';
    return this.renderTemplate('reservation-started', {
      firstName,
      unitName,
      reservationLink,
      greeting,
      whatsappUrl,
      emailTitle: 'Reservation <em>In Progress</em>',
      emailSubtitle: 'Luxury Private Retreats · Bali',
    });
  }

  private generateReservationExpiredEmailHtml(
    firstName: string,
    villaName: string,
    reservationId: string,
    reservedOn: string,
    expiredOn: string,
  ): string {
    const greeting = firstName ? `Hi ${firstName},` : 'Hi there,';
    const whatsappUrl = 'https://wa.me/6281190010008';
    return this.renderTemplate('reservation-expired', {
      firstName,
      villaName,
      reservationId,
      reservedOn,
      expiredOn,
      greeting,
      whatsappUrl,
      emailTitle: 'Reservation <em>Expired</em>',
      emailSubtitle: 'Luxury Private Retreats · Bali',
    });
  }

  async sendDepositReceivedEmail(
    email: string,
    firstName: string,
    unitName: string,
    consultantName?: string,
    consultantCalendarLink?: string,
  ): Promise<void> {
    const consultant =
      consultantName || process.env.CONSULTANT_NAME || 'Keanu Bali';
    const calendarLink =
      consultantCalendarLink ||
      process.env.CONSULTANT_CALENDAR_LINK ||
      'https://connect.keanuresidences.com/onboarding';
    const currentYear = new Date().getFullYear();

    const html = this.generateDepositReceivedEmailHtml(
      firstName,
      unitName,
      consultant,
      calendarLink,
    );

    const text = `
      Your Reservation Is Confirmed
      
      Hi ${firstName},
      
      Congratulations on your successful reservation for ${unitName}.
    `;

    const subject = 'Your Reservation Is Confirmed';

    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: email,
        subject,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });
      if (ghlSuccess) return;
    }

    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: email,
      subject,
      html,
      text,
    };

    try {
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout after 10 seconds')),
          10000,
        );
      });
      await Promise.race([sendPromise, timeoutPromise]);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  async sendEnquiryAdminNotification(enquiry: {
    fullName: string;
    email: string;
    phone: string;
    property?: string;
    inquiryType: string;
    message?: string;
    contactViaWhatsApp?: boolean;
  }): Promise<void> {
    const adminEmail = process.env.ADMIN_EMAIL || 'congthomas123@gmail.com';

    const html = this.generateEnquiryAdminNotificationHtml(
      enquiry.fullName,
      enquiry.email,
      enquiry.phone,
      enquiry.property || 'General Inquiry',
      enquiry.inquiryType,
      enquiry.message || '',
      enquiry.contactViaWhatsApp ?? false,
    );

    const text = `NEW ENQUIRY RECEIVED\n\nFrom: ${enquiry.fullName}\nEmail: ${enquiry.email}\nPhone: ${enquiry.phone}`;
    const subject = `[ENQUIRY] ${enquiry.inquiryType} — ${enquiry.fullName}`;

    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: adminEmail,
        subject,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });
      if (ghlSuccess) return;
    }

    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: adminEmail,
      subject,
      html,
      text,
    };

    try {
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout')),
          10000,
        );
      });
      await Promise.race([sendPromise, timeoutPromise]);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  async sendEnquiryConfirmation(enquiry: {
    fullName: string;
    email: string;
    phone: string;
    property?: string;
    inquiryType: string;
    message?: string;
    contactViaWhatsApp?: boolean;
  }): Promise<void> {
    const firstName = enquiry.fullName.split(/\s+/)[0] || 'there';

    const html = this.generateEnquiryConfirmationHtml(
      firstName,
      enquiry.inquiryType,
      enquiry.property,
      enquiry.message,
    );

    const text = `Hi ${firstName},\n\nThank you for your enquiry.`;
    const subject = `Thank You for Your Enquiry — Keanu Residences`;

    if (this.ghlEmailService) {
      const ghlSuccess = await this.ghlEmailService.sendEmail({
        to: enquiry.email,
        subject,
        html,
        text,
        from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      });
      if (ghlSuccess) return;
    }

    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@mail.keanuresidences.com',
      to: enquiry.email,
      subject,
      html,
      text,
    };

    try {
      const sendPromise = this.transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Email send timeout')),
          10000,
        );
      });
      await Promise.race([sendPromise, timeoutPromise]);
    } catch (error) {
      throw this.mapEmailError(error);
    }
  }

  generateEnquiryAdminNotificationHtml(
    fullName: string,
    email: string,
    phone: string,
    property: string,
    inquiryType: string,
    message: string,
    contactViaWhatsApp: boolean,
  ): string {
    return this.renderTemplate('enquiry-admin', {
      fullName,
      email,
      phone,
      property,
      inquiryType,
      message,
      contactViaWhatsApp,
      emailTitle: 'New <em>Enquiry</em> Alert',
      emailSubtitle: 'Customer Inquiry Received',
    });
  }

  generateEnquiryConfirmationHtml(
    firstName: string,
    inquiryType: string,
    property?: string,
    message?: string,
  ): string {
    const showProperty = property && property !== 'General Inquiry';
    return this.renderTemplate('enquiry-confirmation', {
      firstName,
      inquiryType,
      property,
      message,
      showProperty,
      emailTitle: 'Enquiry <em>Received</em>',
      emailSubtitle: 'Luxury Private Retreats · Bali',
    });
  }
}
