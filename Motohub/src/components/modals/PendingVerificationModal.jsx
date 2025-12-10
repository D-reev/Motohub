import React from 'react';
import { Modal, Button } from 'antd';
import { ClockCircleOutlined, PhoneOutlined, MailOutlined } from '@ant-design/icons';
import './Modal.css';

export default function PendingVerificationModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      title="Account Pending Verification"
      onCancel={onClose}
      footer={null}
      width={500}
      centered
      closable={true}
    >
      <style>{`
        .ant-modal-header {
          background: linear-gradient(135deg, #FFC300, #FFD54F);
        }
        .ant-modal-title {
          color: #000 !important;
          font-weight: 700;
          font-size: 18px;
        }
        .pending-btn {
          height: 40px;
          border-radius: 8px;
          background: linear-gradient(135deg, #FFC300, #FFD54F) !important;
          border-color: #FFC300 !important;
          color: #000 !important;
          font-weight: 600;
        }
        .pending-btn:hover:not(:disabled) {
          background: linear-gradient(135deg, #FFD54F, #FFC300) !important;
          border-color: #FFD54F !important;
        }
        .verification-card {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 16px;
          margin-top: 16px;
        }
        .verification-item {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 8px 0;
        }
        .verification-number {
          background: #FFC300;
          color: #000;
          border-radius: 50%;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 12px;
          flex-shrink: 0;
        }
        .verification-text {
          color: #374151;
          line-height: 1.6;
        }
        .contact-card {
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 8px;
          padding: 16px;
          margin-top: 16px;
        }
        .contact-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 4px 0;
          color: #92400e;
        }
        .contact-icon {
          font-size: 16px;
          color: #FFC300;
        }
      `}</style>

      <div style={{ marginBottom: '24px', textAlign: 'center' }}>
        <ClockCircleOutlined style={{ fontSize: '64px', color: '#FFC300', marginBottom: '16px' }} />
        <h3 style={{ margin: 0, marginBottom: '8px', fontSize: '20px', fontWeight: 600, color: '#111827' }}>
          Your Account Is Being Verified
        </h3>
        <p style={{ color: '#6B7280', margin: 0, fontSize: '14px', lineHeight: '1.6' }}>
          Thank you for registering! Your account is currently pending verification by our administrators. You will be able to log in once your driver's license has been reviewed and approved.
        </p>
      </div>

      <div className="verification-card">
        <h4 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: 600, color: '#111827' }}>
          What happens next?
        </h4>
        
        <div className="verification-item">
          <div className="verification-number">1</div>
          <div className="verification-text">
            Our team will review your submitted driver's license for authenticity
          </div>
        </div>
        
        <div className="verification-item">
          <div className="verification-number">2</div>
          <div className="verification-text">
            Verification typically takes 24-48 hours during business days
          </div>
        </div>
        
        <div className="verification-item">
          <div className="verification-number">3</div>
          <div className="verification-text">
            Once approved, you'll be able to log in and access all features
          </div>
        </div>
      </div>

      <div className="contact-card">
        <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 600, color: '#92400e' }}>
          Need help or have questions?
        </h4>
        
        <div className="contact-item">
          <PhoneOutlined className="contact-icon" />
          <span>+63 123 456 7890</span>
        </div>
        
        <div className="contact-item">
          <MailOutlined className="contact-icon" />
          <span>support@cjkbmotohub.com</span>
        </div>
      </div>

      <div style={{ marginTop: '24px', textAlign: 'center' }}>
        <p style={{ fontSize: '13px', color: '#9CA3AF', marginBottom: '16px' }}>
          We appreciate your patience as we ensure the security of our platform
        </p>
        <Button 
          className="pending-btn"
          onClick={onClose}
          block
        >
          Close
        </Button>
      </div>
    </Modal>
  );
}
