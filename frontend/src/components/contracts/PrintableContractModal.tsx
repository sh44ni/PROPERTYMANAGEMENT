'use client';

import { openStoredPdf } from '@/lib/pdf/pdfClient';
import { Printer, X, KeyRound, Building } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buildRentalHTML, buildSaleHTML } from '@/lib/pdf/contractTemplates';
import type { RentalContract, SaleContract } from '@/types';
import styles from './PrintableContractModal.module.css';

interface PrintableContractModalProps {
  open: boolean;
  onClose: () => void;
  contract: RentalContract | SaleContract | null;
}

export function PrintableContractModal({
  open,
  onClose,
  contract,
}: PrintableContractModalProps) {
  if (!open || !contract) return null;

  const isRental =
    'monthlyRent' in contract ||
    (contract.contractNumber || '').startsWith('RNT');

  const html = isRental
    ? buildRentalHTML(contract as RentalContract)
    : buildSaleHTML(contract as SaleContract);

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=900,height=750,scrollbars=yes');
    if (!win) {
      alert('Please allow popups to print this contract.');
      return;
    }
    if (openStoredPdf(win, 'monthlyRent' in contract ? 'rental' : 'sale', html, 'contract.pdf')) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    // Small delay to let fonts/styles load before printing
    setTimeout(() => win.print(), 700);
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarTitle}>
            {isRental ? <KeyRound size={16} /> : <Building size={16} />}
            <span>
              {isRental ? 'Tenancy Agreement' : 'Sale Contract'} — {contract.contractNumber}
            </span>
          </div>
          <div className={styles.actions}>
            <Button variant="outline" onClick={handlePrint} style={{ color: '#fff', borderColor: '#555' }}>
              <Printer size={14} />
              Print / Save PDF
            </Button>
            <Button variant="ghost" onClick={onClose} style={{ color: '#fff' }}>
              <X size={16} />
            </Button>
          </div>
        </div>

        {/* Paper Preview */}
        <div className={styles.paperWrapper}>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>
    </div>
  );
}
