import { useEffect, useRef } from "react";
import { formatCurrency } from "../utils/format";

const PayslipReceipt = ({ payslipData, onClose }) => {
  const printRef = useRef(null);

  const {
    fullName = "N/A",
    month,
    year,
    basicSalary = 0,
    overtimePay = 0,
    totalDeductions = 0,
    netSalary = 0,
    bankName = "N/A",
  } = payslipData || {};

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;

    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Payslip - ${fullName}</title>
          <style>
            body { font-family: Helvetica, Arial, sans-serif; margin: 0; padding: 40px; color: #333; background: #fff; }
            .header { text-align: center; border-bottom: 3px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
            .company-name { font-size: 36px; font-weight: bold; color: #1e40af; margin-bottom: 5px; letter-spacing: 2px; }
            .logo-subtitle { font-size: 14px; color: #666; margin-bottom: 15px; }
            .title { font-size: 28px; font-weight: bold; margin-top: 20px; color: #1e40af; }
            .payslip-container { max-width: 800px; margin: 0 auto; }
            .employee-info { margin-bottom: 30px; }
            .info-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #eee; }
            .info-label { font-weight: bold; color: #555; }
            .salary-table { width: 100%; border-collapse: collapse; margin: 20px 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
            .salary-table th { background-color: #2563eb; color: white; padding: 14px 16px; text-align: left; font-size: 14px; }
            .salary-table td { padding: 14px 16px; border-bottom: 1px solid #eee; font-size: 14px; }
            .salary-table tr:nth-child(even) { background-color: #f9fafb; }
            .salary-table tr:hover { background-color: #f0f9ff; }
            .net-salary { font-size: 28px; font-weight: bold; color: #059669; text-align: right; margin-top: 30px; padding: 20px; background: #f0fdf4; border-radius: 8px; }
            .footer { text-align: center; margin-top: 50px; padding-top: 20px; border-top: 1px solid #eee; color: #666; font-size: 12px; }
            .bank-info { background-color: #f0f9ff; padding: 16px 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb; }
            .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 80px; color: rgba(37, 99, 235, 0.05); font-weight: bold; pointer-events: none; z-index: -1; }
            @media print {
              body { padding: 20px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="watermark">FOUR STACK</div>
          <div class="payslip-container">
            <div class="header">
              <div class="company-name">FOUR STACK</div>
              <div class="logo-subtitle">◆ Professional Payroll Services ◆ Employee Management System ◆</div>
              <div class="title">PAYSLIP</div>
            </div>

            <div class="employee-info">
              <div class="info-row">
                <span class="info-label">Employee:</span>
                <span>${fullName}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Period:</span>
                <span>${month}/${year}</span>
              </div>
              <div class="bank-info">
                <div class="info-row" style="border: none; padding: 4px 0;">
                  <span class="info-label">Paid via:</span>
                  <span>${bankName}</span>
                </div>
              </div>
            </div>

            <table class="salary-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th style="text-align: right;">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Basic Salary</td>
                  <td style="text-align: right;">$${Number(basicSalary).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>Overtime Pay</td>
                  <td style="text-align: right;">$${Number(overtimePay).toFixed(2)}</td>
                </tr>
                <tr>
                  <td>Total Deductions</td>
                  <td style="text-align: right;">-$${Number(totalDeductions).toFixed(2)}</td>
                </tr>
              </tbody>
            </table>

            <div class="net-salary">
              Net Salary: $${Number(netSalary).toFixed(2)}
            </div>

            <div class="footer">
              <p>This is a computer-generated payslip. No signature required.</p>
              <p>© 2026 FOUR STACK - All Rights Reserved</p>
              <p style="margin-top: 10px; font-size: 10px; color: #999;">Generated on ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</p>
            </div>

            <div class="no-print" style="text-align: center; margin-top: 30px;">
              <button onclick="window.print()" style="padding: 12px 40px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 16px; font-weight: bold;">Print / Save as PDF</button>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="payslip-modal" ref={printRef} onClick={(e) => e.stopPropagation()}>
        <div className="payslip-header">
          <div className="company-logo">
            <span className="company-name-large">FOUR STACK</span>
            <span className="company-tagline">Professional Payroll Services</span>
          </div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="payslip-body">
          <div className="payslip-title">PAYSLIP</div>

          <div className="employee-details">
            <div className="detail-row">
              <span className="detail-label">Employee:</span>
              <span className="detail-value">{fullName}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Period:</span>
              <span className="detail-value">{month}/{year}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Paid via:</span>
              <span className="detail-value">{bankName}</span>
            </div>
          </div>

          <table className="payslip-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Basic Salary</td>
                <td>{formatCurrency(basicSalary)}</td>
              </tr>
              <tr>
                <td>Overtime Pay</td>
                <td>{formatCurrency(overtimePay)}</td>
              </tr>
              <tr>
                <td>Total Deductions</td>
                <td>-{formatCurrency(totalDeductions)}</td>
              </tr>
            </tbody>
          </table>

          <div className="net-salary-display">
            <span>Net Salary:</span>
            <span className="net-amount">{formatCurrency(netSalary)}</span>
          </div>
        </div>

        <div className="payslip-footer">
          <p>This is a computer-generated payslip. No signature required.</p>
          <p>© 2026 FOUR STACK - All Rights Reserved</p>
        </div>

        <div className="payslip-actions">
          <button className="button secondary" onClick={onClose}>Close</button>
          <button className="button primary" onClick={handlePrint}>
            Print / Save as PDF
          </button>
        </div>
      </div>
    </div>
  );
};

export default PayslipReceipt;
