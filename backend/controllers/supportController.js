const { createGmailTransporter } = require('../config/nodemailerConfig');

const REQUIRED_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'issueType', 'message'];

const formatMailBody = (payload) => {
  const { firstName, lastName, email, phone, issueType, message } = payload;
  return `
Support ticket submitted from the Cafe app.

Name: ${firstName} ${lastName}
Email: ${email}
Phone: ${phone}
Issue Type: ${issueType}

Message:
${message}
`;
};

exports.sendSupportMail = async (req, res) => {
  try {
    // Log received data for debugging (remove in production)
    console.log('Received support request:', JSON.stringify(req.body, null, 2));

    // Validate required fields - handle both string and other types
    const missing = REQUIRED_FIELDS.filter((field) => {
      const value = req.body[field];
      // Check if value exists and is not empty after converting to string and trimming
      if (value === undefined || value === null) {
        return true;
      }
      const stringValue = String(value).trim();
      return stringValue === '';
    });

    if (missing.length) {
      console.log('Missing fields:', missing);
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missing.join(', ')}`,
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(req.body.email)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email address format',
      });
    }

    // Create Gmail transporter
    const transporter = createGmailTransporter();
    if (!transporter) {
      console.error('❌ Email transporter creation failed. Check environment variables.');
      return res.status(500).json({
        success: false,
        message: 'Email service is not configured on the server. Please contact the administrator.',
      });
    }

    // Get sender email - try multiple sources
    const senderEmail = process.env.GMAIL_USER || 
                       process.env.SMTP_USERNAME || 
                       process.env.EMAIL_FROM || 
                       'fundraising2121@gmail.com';
    const recipientEmail = process.env.SUPPORT_INBOX || 'rootai804@gmail.com';
    const userEmail = req.body.email; // User's email for reply-to

    // Prepare email content - ensure all values are strings
    const firstName = String(req.body.firstName || '').trim();
    const lastName = String(req.body.lastName || '').trim();
    const phone = String(req.body.phone || '').trim();
    const issueType = String(req.body.issueType || '').trim();
    const message = String(req.body.message || '').trim();
    const fullName = `${firstName} ${lastName}`;

    const mailOptions = {
      from: `"Cafe Support" <${senderEmail}>`,
      to: recipientEmail,
      replyTo: userEmail, // When you reply, it goes to the user's email
      subject: `Support Request: ${issueType}`,
      text: formatMailBody(req.body),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background-color: #14A800; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
            <h2 style="margin: 0; color: white;">New Support Request</h2>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">From Cafe Food Delivery App</p>
          </div>
          
          <div style="background-color: #f9f9f9; padding: 20px; border: 1px solid #e0e0e0; border-top: none;">
            <div style="margin-bottom: 15px;">
              <strong style="color: #333; display: inline-block; width: 120px;">Name:</strong>
              <span style="color: #666;">${fullName}</span>
            </div>
            
            <div style="margin-bottom: 15px;">
              <strong style="color: #333; display: inline-block; width: 120px;">Email:</strong>
              <span style="color: #666;">${userEmail}</span>
            </div>
            
            <div style="margin-bottom: 15px;">
              <strong style="color: #333; display: inline-block; width: 120px;">Phone:</strong>
              <span style="color: #666;">${phone}</span>
            </div>
            
            <div style="margin-bottom: 15px;">
              <strong style="color: #333; display: inline-block; width: 120px;">Issue Type:</strong>
              <span style="color: #666;">${issueType}</span>
            </div>
          </div>
          
          <div style="background-color: white; padding: 20px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
            <h3 style="color: #14A800; margin-top: 0;">Message:</h3>
            <p style="color: #333; white-space: pre-wrap; line-height: 1.6; background-color: #f9f9f9; padding: 15px; border-radius: 4px; border-left: 4px solid #14A800;">
              ${message}
            </p>
          </div>
          
          <div style="margin-top: 20px; padding: 15px; background-color: #fff3cd; border-radius: 4px; border-left: 4px solid #ffc107;">
            <p style="margin: 0; color: #856404; font-size: 12px;">
              <strong>Note:</strong> Click "Reply" to respond directly to ${userEmail}
            </p>
          </div>
        </div>
      `,
    };

    // Send email
    await transporter.sendMail(mailOptions);

    return res.json({
      success: true,
      message: 'Support request sent successfully',
    });
  } catch (error) {
    console.error('Support email error:', error.message);
    
    // Provide more specific error messages
    if (error.code === 'EAUTH') {
      return res.status(500).json({
        success: false,
        message: 'Email authentication failed. Please check Gmail App Password configuration.',
      });
    }
    
    if (error.code === 'ECONNECTION' || error.code === 'ETIMEDOUT') {
      return res.status(500).json({
        success: false,
        message: 'Unable to connect to email server. Please check your internet connection.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to send support email. Please try again later.',
    });
  }
};


