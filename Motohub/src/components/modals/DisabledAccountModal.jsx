import React from 'react';
import { Modal, Button } from 'antd';
import { StopOutlined, PhoneOutlined, MailOutlined, EnvironmentOutlined } from '@ant-design/icons';
import './Modal.css';

export default function DisabledAccountModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      title="Account Disabled"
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
        .disabled-account-btn {
          height: 40px;
          border-radius: 8px;
          background: linear-gradient(135deg, #FFC300, #FFD54F) !important;
          border-color: #FFC300 !important;
          color: #000 !important;
          font-weight: 600;
        }
        .disabled-account-btn:hover:not(:disabled) {
          background: linear-gradient(135deg, #FFD54F, #FFC300) !important;
          border-color: #FFD54F !important;
        }
        .support-info-card {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 16px;
          margin-top: 16px;
        }
        .support-info-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 0;
          color: #374151;
        }
        .support-info-item:not(:last-child) {
          border-bottom: 1px solid #e5e7eb;
        }
        .support-icon {
          font-size: 18px;
          color: #FFC300;
        }
        .support-label {
          font-weight: 600;
          min-width: 80px;
        }
        .support-value {
          color: #6B7280;
        }
      `}</style>

      <div style={{ marginBottom: '24px', textAlign: 'center' }}>
        <StopOutlined style={{ fontSize: '64px', color: '#EF4444', marginBottom: '16px' }} />
        <h3 style={{ margin: 0, marginBottom: '8px', fontSize: '20px', fontWeight: 600, color: '#111827' }}>
          Your Account Has Been Disabled
        </h3>
        <p style={{ color: '#6B7280', margin: 0, fontSize: '14px', lineHeight: '1.6' }}>
          Your account has been disabled by an administrator. If you believe this is an error or would like to request account reactivation, please contact our support team.
        </p>
      </div>

      <div className="support-info-card">
        <h4 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: 600, color: '#111827' }}>
          Contact Support
        </h4>
        
        <div className="support-info-item">
          <PhoneOutlined className="support-icon" />
          <span className="support-label">Phone:</span>
          <span className="support-value">+63 123 456 7890</span>
        </div>
        
        <div className="support-info-item">
          <MailOutlined className="support-icon" />
          <span className="support-label">Email:</span>
          <span className="support-value">support@cjkbmotohub.com</span>
        </div>
        
        <div className="support-info-item">
          <EnvironmentOutlined className="support-icon" />
          <span className="support-label">Location:</span>
          <span className="support-value">CJKB Motohub, Marikina City, Philippines</span>
        </div>
      </div>

      <div style={{ marginTop: '24px', textAlign: 'center' }}>
        <p style={{ fontSize: '13px', color: '#9CA3AF', marginBottom: '16px' }}>
          Our support team is available Monday to Saturday, 8:00 AM - 6:00 PM
        </p>
        <Button 
          className="disabled-account-btn"
          onClick={onClose}
          block
        >
          Close
        </Button>
      </div>
    </Modal>
  );
}
