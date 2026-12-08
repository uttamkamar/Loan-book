import React, { useState, useEffect, useMemo, useRef, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { formatTime12Hour } from '../utils/dateUtils';
import { 
  Search, Filter, ShieldAlert, ShieldCheck, FileText, PlusCircle, 
  CheckCircle, Clock, Trash2, Edit3, Eye, EyeOff, FolderOpen,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MoreVertical
} from 'lucide-react';

function formatNiceDate(dateStr) {
  if (!dateStr) return '-';
  if (/[a-zA-Z]/.test(dateStr) && dateStr.includes(' ')) return dateStr;

  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);

      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = months[monthIdx] || parts[1];

      const suffix = (day === 1 || day === 21 || day === 31) ? 'st'
        : (day === 2 || day === 22) ? 'nd'
        : (day === 3 || day === 23) ? 'rd' : 'th';

      return `${day}${suffix} ${month} ${year}`;
    }
  } catch (e) {}

  return dateStr;
}

export default function LoanTable({ 
  loans = [], 
  isGlobalPrivacyOn = false,
  onOpenInstallmentModal, 
  onOpenCollateralModal, 
  onOpenPaperworkModal, 
  onOpenFullDetailsModal,
  onOpenProofModal,
  onEditLoan, 
  onDeleteLoan,
  onToggleFlag,
  onUpdateTagColor
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [highValueOnly, setHighValueOnly] = useState(false);

  // Pagination State (Default 10 entries per page)
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Per-row privacy state overrides
  const [toggledRows, setToggledRows] = useState(new Set());

  // Row Actions More Menu State
  const [openMenuLoanId, setOpenMenuLoanId] = useState(null);
  const [menuPosition, setMenuPosition] = useState(null);
  const triggerRefs = useRef({});
  const dropdownRef = useRef(null);
  const tableScrollRef = useRef(null);

  const isRowMasked = useCallback((loanId) => {
    if (isGlobalPrivacyOn) {
      return !toggledRows.has(loanId);
    }
    return toggledRows.has(loanId);
  }, [isGlobalPrivacyOn, toggledRows]);

  const updateMenuPosition = useCallback(() => {
    if (openMenuLoanId === null) return;
    const triggerEl = triggerRefs.current[openMenuLoanId];
    if (!triggerEl) {
      setOpenMenuLoanId(null);
      return;
    }

    const rect = triggerEl.getBoundingClientRect();
    const scrollContainer = tableScrollRef.current;
    if (scrollContainer) {
      const containerRect = scrollContainer.getBoundingClientRect();
      if (rect.right < containerRect.left || rect.left > containerRect.right) {
        setOpenMenuLoanId(null);
        return;
      }
    }
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setOpenMenuLoanId(null);
      return;
    }

    const menuEl = dropdownRef.current;
    const menuWidth = menuEl ? menuEl.offsetWidth : 170;
    const menuHeight = menuEl ? menuEl.offsetHeight : 168;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow;
    const top = openUpward
      ? Math.max(8, rect.top - menuHeight - 4)
      : Math.min(rect.bottom + 4, window.innerHeight - menuHeight - 8);

    setMenuPosition({
      top,
      left,
      transformOrigin: openUpward ? 'bottom right' : 'top right'
    });
  }, [openMenuLoanId]);

  useLayoutEffect(() => {
    if (openMenuLoanId === null) {
      setMenuPosition(null);
      return;
    }
    updateMenuPosition();
  }, [openMenuLoanId, updateMenuPosition]);

  useEffect(() => {
    if (openMenuLoanId !== null && isRowMasked(openMenuLoanId)) {
      setOpenMenuLoanId(null);
      setMenuPosition(null);
    }
  }, [openMenuLoanId, isRowMasked]);

  // Close row actions dropdown on click/focus outside or Escape key press
  useEffect(() => {
    if (openMenuLoanId === null) return;

    const handleClickOutside = (e) => {
      if (!(e.target instanceof Element)) return;
      if (!e.target.closest('.row-actions-container') && !e.target.closest('.row-actions-dropdown')) {
        setOpenMenuLoanId(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenuLoanId(null);
      }
    };
    const handleReposition = () => updateMenuPosition();

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('focusin', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('focusin', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [openMenuLoanId, updateMenuPosition]);

  const toggleRowPrivacy = (loanId) => {
    setToggledRows(prev => {
      const next = new Set(prev);
      if (next.has(loanId)) next.delete(loanId);
      else next.add(loanId);
      return next;
    });
  };

  // Compact space-saving Privacy Masking (e.g. B** D** W**)
  const maskName = (name) => {
    if (!name) return 'B**';
    const parts = name.trim().split(/\s+/);
    return parts.map(p => p.length > 0 ? p[0] + '**' : '*').join(' ');
  };

  const formatCurrency = (val, masked) => {
    if (masked) return '₹ •••••';
    const num = Number(val || 0);
    const hasDecimals = num % 1 !== 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2
    });
  };

  // Reset pagination to page 1 on search, filter, or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, highValueOnly, pageSize]);

  // Memoized Filtering & Downside Sorting Logic for instant search & filter
  const filteredLoans = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    const cleanIdTerm = term.replace('#', '').replace(/^id/i, '').trim();

    const matched = loans.filter(loan => {
      const matchesSearch = !term ||
        String(loan.id) === term ||
        (cleanIdTerm && String(loan.id) === cleanIdTerm) ||
        (loan.loan_taker || '').toLowerCase().includes(term) ||
        (loan.guarantor_name || '').toLowerCase().includes(term) ||
        (loan.remark || '').toLowerCase().includes(term) ||
        (loan.payment_mode || '').toLowerCase().includes(term);

      const matchesStatus = statusFilter === 'all' || loan.status === statusFilter;
      const matchesHighValue = !highValueOnly || (loan.requires_collateral || parseFloat(loan.loan_amount) >= 30000);

      return matchesSearch && matchesStatus && matchesHighValue;
    });

    // Ensure all received / settled loans are positioned at the downside / bottom of the table
    return [...matched].sort((a, b) => {
      const aReceived = a.status === 'received' ? 1 : 0;
      const bReceived = b.status === 'received' ? 1 : 0;
      return aReceived - bReceived;
    });
  }, [loans, searchTerm, statusFilter, highValueOnly]);

  // Pagination Slice Calculations
  const effectivePageSize = Number(pageSize) || 10;
  const totalEntries = filteredLoans.length;
  const totalPages = effectivePageSize >= totalEntries ? 1 : Math.max(1, Math.ceil(totalEntries / effectivePageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedLoans = useMemo(() => {
    if (effectivePageSize >= totalEntries) return filteredLoans;
    const start = (safeCurrentPage - 1) * effectivePageSize;
    return filteredLoans.slice(start, start + effectivePageSize);
  }, [filteredLoans, safeCurrentPage, effectivePageSize, totalEntries]);

  const startIndex = totalEntries === 0 ? 0 : (safeCurrentPage - 1) * effectivePageSize + 1;
  const endIndex = Math.min(totalEntries, safeCurrentPage * effectivePageSize);

  // Helper to calculate exact interest actually received in cash for a loan
  function calculateEarnedInterest(loan) {
    if (!loan) return 0;
    const principal = parseFloat(loan.loan_amount) || 0;
    const installments = loan.installments || [];
    const rate = parseFloat(loan.interest_rate) || 0;

    if (loan.status === 'received') {
      const totalPaid = installments.length > 0
        ? installments.reduce((acc, i) => acc + (parseFloat(i.amount_paid) || 0), 0)
        : Math.max(0, (parseFloat(loan.total_amount) || (principal + (parseFloat(loan.interest_amount) || 0))) - (parseFloat(loan.discount_amount) || 0));
      
      return Math.max(0, Math.round((totalPaid - principal) * 100) / 100);
    }

    if (installments.length > 0) {
      if (loan.interest_type === 'flat') {
        const totalPaid = installments.reduce((acc, i) => acc + (parseFloat(i.amount_paid) || 0), 0);
        const fixedInterest = Math.round((principal * (rate / 100)) * 100) / 100;
        return Math.min(totalPaid, fixedInterest);
      }

      let currentPrincipal = principal;
      let initialInterest = Math.round((principal * (rate / 100)) * 100) / 100;
      let unpaidInterestAccrued = initialInterest;
      let earnedInterest = 0;

      const sortedInsts = [...installments].sort((a, b) => {
        const dateA = new Date(a.payment_date || a.created_at || 0).getTime();
        const dateB = new Date(b.payment_date || b.created_at || 0).getTime();
        if (dateA !== dateB) return dateA - dateB;
        return (a.installment_no || 0) - (b.installment_no || 0);
      });

      for (const inst of sortedInsts) {
        const paid = parseFloat(inst.amount_paid) || 0;
        const discount = parseFloat(inst.discount_amount) || 0;
        
        const rawPrincipalPaid = inst.principal_paid !== undefined && inst.principal_paid !== null && inst.principal_paid !== ''
          ? parseFloat(inst.principal_paid)
          : null;

        let interestPaid = 0;
        let principalPaid = 0;

        const isExplicitOverride = Boolean(inst.is_override) || (
          rawPrincipalPaid !== null && 
          rawPrincipalPaid > 0 && 
          (rawPrincipalPaid !== paid || unpaidInterestAccrued === 0)
        );

        if (isExplicitOverride) {
          principalPaid = Math.min(currentPrincipal, rawPrincipalPaid);
          interestPaid = Math.max(0, paid - principalPaid);
        } else {
          interestPaid = Math.min(paid, unpaidInterestAccrued);
          principalPaid = Math.max(0, paid - interestPaid);
        }

        earnedInterest += interestPaid;
        unpaidInterestAccrued = Math.max(0, Math.round((unpaidInterestAccrued - interestPaid) * 100) / 100);
        currentPrincipal = Math.max(0, Math.round((currentPrincipal - principalPaid - discount) * 100) / 100);

        if (unpaidInterestAccrued === 0 && currentPrincipal > 0) {
          const extVal = inst.extension_interest !== undefined && inst.extension_interest !== null && inst.extension_interest !== ''
            ? parseFloat(inst.extension_interest)
            : null;
          if (extVal !== null && !isNaN(extVal) && extVal > 0) {
            unpaidInterestAccrued = extVal;
          }
        }
      }

      return Math.round(earnedInterest * 100) / 100;
    }

    return 0;
  }

  // Downside summary calculations memoized for optimal performance
  const downsideSummary = useMemo(() => {
    const receivedLoansList = loans.filter(l => l.status === 'received');
    const receivedLoansCount = receivedLoansList.length;

    const receivedInterestTotal = loans.reduce((acc, l) => acc + calculateEarnedInterest(l), 0);

    const totalCashCollected = loans.reduce((acc, l) => {
      const insts = l.installments || [];
      if (insts.length > 0) {
        return acc + insts.reduce((sum, i) => sum + (parseFloat(i.amount_paid) || 0), 0);
      } else if (l.status === 'received') {
        const origTot = parseFloat(l.total_amount) || ((parseFloat(l.loan_amount) || 0) + (parseFloat(l.interest_amount) || 0));
        const disc = parseFloat(l.discount_amount) || 0;
        return acc + Math.max(0, origTot - disc);
      }
      return acc;
    }, 0);

    const receivedPrincipalTotal = Math.max(0, totalCashCollected - receivedInterestTotal);
    const receivedGrandTotal = totalCashCollected;

    return {
      receivedLoansCount,
      receivedInterestTotal,
      receivedPrincipalTotal,
      receivedGrandTotal
    };
  }, [loans]);

  const { receivedLoansCount, receivedInterestTotal, receivedPrincipalTotal, receivedGrandTotal } = downsideSummary;

  const openMenuLoan = useMemo(() => {
    if (openMenuLoanId === null) return null;
    const found = paginatedLoans.find(l => l.id === openMenuLoanId) || null;
    if (!found || isRowMasked(found.id)) return null;
    return found;
  }, [openMenuLoanId, paginatedLoans, isRowMasked]);

  return (
    <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
      
      {/* Search & Filter Header Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem',
        marginBottom: '1rem'
      }}>
        
        {/* Search Bar (Supports Search by Loan ID, Borrower Name, Remarks, Payment Mode) */}
        <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
          <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input 
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.5rem', fontSize: '0.825rem' }}
            placeholder="Search loan ID (#1), borrower name, remarks, payment mode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Filter & Page Size Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
          
          {/* Page Size Select Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Show:</span>
            <select 
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              <option value={5}>5 per page</option>
              <option value={10}>10 per page (Default)</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
              <option value={999999}>All entries</option>
            </select>
          </div>

          {/* Status Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={15} color="var(--text-secondary)" />
            <select 
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="received">Received / Paid</option>
              <option value="overdue">Overdue</option>
              <option value="forfeited">Forfeited Collateral</option>
            </select>
          </div>

          {/* Toggle >30k High Value Filter */}
          <button 
            onClick={() => setHighValueOnly(!highValueOnly)}
            className={`btn ${highValueOnly ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.78rem', padding: '0.4rem 0.75rem' }}
          >
            <ShieldAlert size={14} />
            <span>&gt; 30k Loans Only</span>
          </button>

        </div>

      </div>

      {/* Main Ledger Table */}
      <div ref={tableScrollRef} style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.825rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, width: '48px', whiteSpace: 'nowrap' }}>Privacy</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, width: '98px', whiteSpace: 'nowrap' }}>Date</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, width: '205px', minWidth: '198px', maxWidth: '210px' }}>Loan Taker</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, minWidth: '105px', whiteSpace: 'nowrap' }}>Amount</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, minWidth: '112px', width: '112px', whiteSpace: 'nowrap' }}>Rate & Tenure</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, minWidth: '109px', width: '109px', whiteSpace: 'nowrap' }}>Return Date</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, minWidth: '103px', width: '103px', whiteSpace: 'nowrap' }}>Interest</th>
              <th style={{ padding: '0.75rem 0.45rem', fontWeight: 700, minWidth: '124px', width: '132px', whiteSpace: 'nowrap' }}>Total / Due</th>
              <th style={{ padding: '0.75rem 0.45rem', fontWeight: 700, minWidth: '112px', width: '118px', whiteSpace: 'nowrap' }}>Installments</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, minWidth: '94px', width: '102px', whiteSpace: 'nowrap' }}>Status</th>
              <th style={{ padding: '0.75rem 0.4rem', fontWeight: 700, minWidth: '165px', width: '179px', textAlign: 'right', whiteSpace: 'nowrap' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedLoans.length === 0 ? (
              <tr>
                <td colSpan="11" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No loan records found matching your filters.
                </td>
              </tr>
            ) : (
              paginatedLoans.map((loan) => {
                const isHighValue = loan.requires_collateral || loan.loan_amount >= 30000;
                const hasCollateral = (loan.collaterals && loan.collaterals.length > 0);
                const hasDocs = (loan.documents && loan.documents.length > 0);
                const hasProof = Boolean(loan.proof_path) || (loan.installments || []).some(i => Boolean(i.proof_path));
                const installmentsPaid = (loan.installments || []).reduce((acc, i) => acc + (parseFloat(i.amount_paid) || 0), 0);
                const masked = isRowMasked(loan.id);
                const firstInst = loan.installments && loan.installments.length > 0 ? loan.installments[0] : null;

                const TAG_COLORS = {
                  red: { bg: 'rgba(239, 68, 68, 0.18)', hoverBg: 'rgba(239, 68, 68, 0.28)', borderLeft: '4px solid #ef4444', dotHex: '#ef4444' },
                  yellow: { bg: 'rgba(234, 179, 8, 0.18)', hoverBg: 'rgba(234, 179, 8, 0.28)', borderLeft: '4px solid #eab308', dotHex: '#eab308' },
                  green: { bg: 'rgba(34, 197, 94, 0.18)', hoverBg: 'rgba(34, 197, 94, 0.28)', borderLeft: '4px solid #22c55e', dotHex: '#22c55e' }
                };

                const tagStyle = loan.tag_color ? TAG_COLORS[loan.tag_color.toLowerCase()] : null;
                const defaultBg = tagStyle 
                  ? tagStyle.bg 
                  : masked 
                    ? 'rgba(15, 23, 42, 0.2)' 
                    : isHighValue 
                      ? 'rgba(168, 85, 247, 0.03)' 
                      : 'transparent';
                const hoverBg = tagStyle ? tagStyle.hoverBg : 'var(--bg-card-hover)';

                return (
                  <tr 
                    key={loan.id} 
                    style={{ 
                      borderBottom: '1px solid var(--border-color)',
                      borderLeft: tagStyle ? tagStyle.borderLeft : '4px solid transparent',
                      transition: 'background 0.2s',
                      backgroundColor: defaultBg
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = hoverBg}
                    onMouseLeave={(e) => e.currentTarget.style.background = defaultBg}
                  >
                    
                    {/* Individual Row Privacy Eye Toggle */}
                    <td style={{ padding: '0.75rem 0.4rem' }}>
                      <button 
                        onClick={() => toggleRowPrivacy(loan.id)}
                        className={`btn ${masked ? 'btn-warning' : 'btn-secondary'}`}
                        style={{ padding: '0.25rem 0.45rem' }}
                        title={masked ? "Click to Show Details for this Borrower" : "Click to Hide Details for this Borrower"}
                      >
                        {masked ? <EyeOff size={15} color="currentColor" /> : <Eye size={15} color="currentColor" />}
                      </button>
                    </td>

                    {/* Formatted Nice Date & Time */}
                    <td style={{ padding: '0.75rem 0.4rem', whiteSpace: 'nowrap', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                      <div>{formatNiceDate(loan.date_given)}</div>
                      {loan.time_given && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.2rem', marginTop: '0.1rem' }}>
                          <Clock size={11} color="#818cf8" />
                          <span>{formatTime12Hour(loan.time_given)}</span>
                        </div>
                      )}
                    </td>

                    {/* Loan Taker */}
                    <td style={{ padding: '0.75rem 0.4rem', fontWeight: 700, color: 'var(--text-primary)', width: '205px', minWidth: '198px', maxWidth: '210px', overflowWrap: 'anywhere' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {tagStyle && (
                          <span 
                            title={`Marked with ${loan.tag_color} tag`}
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: tagStyle.dotHex,
                              boxShadow: `0 0 6px ${tagStyle.dotHex}`,
                              flexShrink: 0
                            }}
                          />
                        )}
                        <span>{masked ? maskName(loan.loan_taker) : loan.loan_taker}</span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                        Mode: <span style={{ color: 'var(--text-secondary)' }}>{loan.payment_mode || 'Gpay'}</span>
                        {loan.guarantor_name && (
                          <span style={{ marginLeft: '0.4rem', color: '#a855f7' }}>
                            | G: {masked ? maskName(loan.guarantor_name) : loan.guarantor_name}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Loan Amount */}
                    <td style={{ padding: '0.75rem 0.4rem', fontWeight: 800, whiteSpace: 'nowrap' }} className="mono">
                      <div style={{ color: 'var(--text-primary)' }}>{formatCurrency(loan.loan_amount, masked)}</div>
                      {isHighValue && (
                        (loan.risk_level === 'High Risk' || (loan.remark || '').includes('[HIGH RISK]') || (!hasCollateral && !hasDocs && loan.requires_collateral === 0)) ? (
                          <span className="badge" style={{ fontSize: '0.58rem', marginTop: '0.15rem', padding: '0.1rem 0.35rem', background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.4)' }}>
                            ⚠️ High Risk
                          </span>
                        ) : (
                          <span className="badge badge-highvalue" style={{ fontSize: '0.58rem', marginTop: '0.15rem', padding: '0.1rem 0.35rem' }}>
                            🛡️ &gt;30K Security
                          </span>
                        )
                      )}
                    </td>

                    {/* Interest Rate & Tenure */}
                    <td style={{ padding: '0.75rem 0.4rem', whiteSpace: 'nowrap' }}>
                      <div className="mono" style={{ fontWeight: 700, color: '#6366f1' }}>
                        {masked ? '••%' : `${loan.interest_rate}%`}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{loan.interest_tenure}</div>
                    </td>

                    {/* Return Date */}
                    <td style={{ padding: '0.75rem 0.4rem', fontSize: '0.78rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {loan.return_date || '-'}
                    </td>

                    {/* Interest Amount (Always 1 Single Line) */}
                    <td style={{ padding: '0.75rem 0.4rem', fontWeight: 700, color: '#10b981', whiteSpace: 'nowrap' }} className="mono">
                      +{formatCurrency(loan.interest_amount, masked)}
                    </td>

                    {/* Total Amount & Remaining Due */}
                    <td style={{ padding: '0.75rem 0.45rem', whiteSpace: 'nowrap' }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Total Payable:</div>
                      <div className="mono" style={{ fontWeight: 700, color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                        {formatCurrency(loan.total_amount, masked)}
                      </div>
                      <div style={{ marginTop: '0.2rem' }}>
                        {loan.balance_due <= 0 ? (
                          <span className="badge badge-received" style={{ fontSize: '0.6rem', padding: '0.15rem 0.35rem' }}>Paid in Full</span>
                        ) : (
                          <div>
                            <div style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 700 }}>Remaining Due:</div>
                            <div className="mono" style={{ fontSize: '0.86rem', color: '#f59e0b', fontWeight: 800 }}>
                              {formatCurrency(loan.balance_due, masked)}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* INSTALLMENTS CELL */}
                    <td style={{ padding: '0.75rem 0.45rem', whiteSpace: 'normal' }}>
                      {installmentsPaid > 0 ? (
                        <div>
                          <div className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#10b981', whiteSpace: 'nowrap' }}>
                            {formatCurrency(installmentsPaid, masked)} paid
                          </div>
                          
                          {firstInst && (
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.1rem', lineHeight: '1.25' }}>
                              <div style={{ whiteSpace: 'nowrap' }}>1st: {formatCurrency(firstInst.amount_paid, masked)}</div>
                              <div style={{ whiteSpace: 'nowrap' }}>on {formatNiceDate(firstInst.payment_date)}</div>
                            </div>
                          )}

                          {loan.installments.length > 1 && (
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const hasProof = loan.proof_path || (loan.installments || []).some(i => i.proof_path);
                                if (hasProof && onOpenProofModal) {
                                  onOpenProofModal(loan);
                                } else {
                                  onOpenFullDetailsModal(loan);
                                }
                              }}
                              style={{ 
                                fontSize: '0.69rem', 
                                color: '#818cf8', 
                                marginTop: '0.2rem', 
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                fontWeight: 600,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <span>({loan.installments.length} payments 📁)</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>None</span>
                      )}
                    </td>

                    {/* Status Badge (Reduced Text Size) */}
                    <td style={{ padding: '0.75rem 0.4rem', whiteSpace: 'nowrap' }}>
                      <span className={`badge badge-${loan.status}`} style={{ fontSize: '0.62rem', padding: '0.15rem 0.4rem' }}>
                        {loan.status === 'received' && <CheckCircle size={11} />}
                        {loan.status === 'active' && <Clock size={11} />}
                        {loan.status === 'forfeited' && <ShieldAlert size={11} />}
                        {loan.status}
                      </span>
                    </td>

                    {/* Row Actions */}
                    <td style={{ padding: '0.75rem 0.4rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.35rem' }}>
                        
                        {/* 1. Compact View File Icon Button */}
                        <button 
                          onClick={() => {
                            if (masked) return;
                            onOpenFullDetailsModal(loan);
                          }}
                          disabled={masked}
                          className="btn btn-secondary"
                          style={{
                            padding: '0.3rem 0.45rem',
                            background: masked ? 'rgba(255, 255, 255, 0.05)' : 'rgba(99, 102, 241, 0.15)',
                            color: masked ? 'var(--text-muted)' : '#818cf8',
                            border: masked ? '1px solid var(--border-color)' : '1px solid rgba(99, 102, 241, 0.3)',
                            opacity: masked ? 0.35 : 1,
                            cursor: masked ? 'not-allowed' : 'pointer',
                            filter: masked ? 'grayscale(1)' : 'none'
                          }}
                          title={masked ? "Privacy Active: Unmask borrower eye toggle to view loan details" : "View loan details"}
                          aria-label={masked ? "Privacy Active: Unmask borrower eye toggle to view loan details" : "View loan details"}
                        >
                          <FolderOpen size={14} />
                        </button>

                        {/* 2. Record Payment (Pay Button - Primary Green Action) */}
                        <button 
                          onClick={() => {
                            if (masked) return;
                            onOpenInstallmentModal(loan);
                          }}
                          disabled={masked}
                          className="btn btn-success"
                          style={{
                            padding: '0.3rem 0.55rem',
                            fontSize: '0.72rem',
                            opacity: masked ? 0.35 : 1,
                            cursor: masked ? 'not-allowed' : 'pointer',
                            filter: masked ? 'grayscale(1)' : 'none'
                          }}
                          title={masked ? "Privacy Active: Unmask borrower eye toggle to record payment" : "Record Payment Installment"}
                          aria-label={masked ? "Privacy Active: Unmask borrower eye toggle to record payment" : "Record Payment Installment"}
                        >
                          <PlusCircle size={13} />
                          <span>{loan.status === 'received' ? 'Payment' : 'Pay'}</span>
                        </button>

                        {/* 3. Three-Dot More Button */}
                        <div className="row-actions-container">
                          <button 
                            ref={(el) => {
                              if (el) triggerRefs.current[loan.id] = el;
                              else delete triggerRefs.current[loan.id];
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (masked) return;
                              setOpenMenuLoanId(openMenuLoanId === loan.id ? null : loan.id);
                            }}
                            disabled={masked}
                            className="btn btn-secondary"
                            style={{
                              padding: '0.3rem 0.45rem',
                              opacity: masked ? 0.35 : 1,
                              cursor: masked ? 'not-allowed' : 'pointer',
                              filter: masked ? 'grayscale(1)' : 'none'
                            }}
                            title={masked ? "Privacy Active: Unmask borrower eye toggle for more actions" : "More actions"}
                            aria-label={masked ? "Privacy Active: Unmask borrower eye toggle for more actions" : "More actions"}
                            aria-expanded={!masked && openMenuLoanId === loan.id}
                          >
                            <MoreVertical size={14} />
                          </button>
                        </div>

                      </div>
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION CONTROLS BAR */}
      {totalEntries > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          marginTop: '1rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--border-color)'
        }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{startIndex}</strong> to <strong style={{ color: 'var(--text-primary)' }}>{endIndex}</strong> of <strong style={{ color: 'var(--text-primary)' }}>{totalEntries}</strong> entries
            {totalEntries !== loans.length && (
              <span style={{ color: 'var(--text-muted)', marginLeft: '0.35rem' }}>(filtered from {loans.length} total)</span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              onClick={() => setCurrentPage(1)}
              disabled={safeCurrentPage === 1}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.5rem', opacity: safeCurrentPage === 1 ? 0.4 : 1, cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer' }}
              title="First Page"
            >
              <ChevronsLeft size={15} />
            </button>
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={safeCurrentPage === 1}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem', opacity: safeCurrentPage === 1 ? 0.4 : 1, cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer' }}
            >
              <ChevronLeft size={15} />
              <span>Prev</span>
            </button>

            <span style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 700, padding: '0 0.5rem' }}>
              Page {safeCurrentPage} of {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={safeCurrentPage === totalPages}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem', opacity: safeCurrentPage === totalPages ? 0.4 : 1, cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer' }}
            >
              <span>Next</span>
              <ChevronRight size={15} />
            </button>
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={safeCurrentPage === totalPages}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.5rem', opacity: safeCurrentPage === totalPages ? 0.4 : 1, cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer' }}
              title="Last Page"
            >
              <ChevronsRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* DOWNSIDE RECEIVED & LEDGER TOTALS SUMMARY FOOTER */}
      <div style={{
        marginTop: '1.25rem',
        padding: '1rem 1.25rem',
        background: 'rgba(34, 197, 94, 0.06)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid rgba(34, 197, 94, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <CheckCircle size={20} color="#10b981" />
          <div>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Downside Summary: All Received Amounts & Ledger Collections
            </h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0' }}>
              Realized collections from settled loan repayments positioned down at the bottom of ledger
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Received Loans:</span>
            <div style={{ fontWeight: 800, color: '#10b981', fontSize: '0.95rem' }}>
              {receivedLoansCount} Settled
            </div>
          </div>
          <div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Repaid Principal:</span>
            <div className="mono" style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
              {formatCurrency(receivedPrincipalTotal, false)}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Earned Profit (Interest):</span>
            <div className="mono" style={{ fontWeight: 800, color: '#6366f1', fontSize: '0.95rem' }}>
              +{formatCurrency(receivedInterestTotal, false)}
            </div>
          </div>
          <div style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '1rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Grand Total Received:</span>
            <div className="mono" style={{ fontWeight: 900, color: '#10b981', fontSize: '1.15rem' }}>
              {formatCurrency(receivedGrandTotal, isGlobalPrivacyOn)}
            </div>
          </div>
        </div>
      </div>

      {/* Three-Dot More Actions Dropdown Portal */}
      {openMenuLoan && createPortal(
        <div
          ref={dropdownRef}
          className="row-actions-dropdown"
          onClick={(e) => e.stopPropagation()}
          style={{
            top: menuPosition ? `${menuPosition.top}px` : '-9999px',
            left: menuPosition ? `${menuPosition.left}px` : '-9999px',
            transformOrigin: menuPosition ? menuPosition.transformOrigin : 'top right',
            visibility: menuPosition ? 'visible' : 'hidden'
          }}
        >
          <button
            className="row-actions-dropdown-item"
            onClick={() => {
              if (isRowMasked(openMenuLoan.id)) return;
              setOpenMenuLoanId(null);
              onEditLoan(openMenuLoan);
            }}
            title="Edit loan details"
          >
            <Edit3 size={14} />
            <span>Edit Loan</span>
          </button>

          {(openMenuLoan.collaterals && openMenuLoan.collaterals.length > 0) ? (
            <button
              className="row-actions-dropdown-item"
              onClick={() => {
                if (isRowMasked(openMenuLoan.id)) return;
                setOpenMenuLoanId(null);
                onOpenCollateralModal(openMenuLoan);
              }}
              title="View Security Collateral Item & Photos"
            >
              <ShieldCheck size={14} color="#a855f7" />
              <span>Collateral ({openMenuLoan.collaterals.length})</span>
            </button>
          ) : parseFloat(openMenuLoan.loan_amount) >= 30000 ? (
            <button
              className="row-actions-dropdown-item"
              onClick={() => {
                if (isRowMasked(openMenuLoan.id)) return;
                setOpenMenuLoanId(null);
                onOpenCollateralModal(openMenuLoan);
              }}
              title="Add Security Collateral"
            >
              <PlusCircle size={14} color="#f59e0b" />
              <span>Add Security</span>
            </button>
          ) : null}

          {(openMenuLoan.documents && openMenuLoan.documents.length > 0) ? (
            <button
              className="row-actions-dropdown-item"
              onClick={() => {
                if (isRowMasked(openMenuLoan.id)) return;
                setOpenMenuLoanId(null);
                onOpenPaperworkModal(openMenuLoan);
              }}
              title="View Attached Paperwork Documents"
            >
              <FileText size={14} color="#6366f1" />
              <span>Papers ({openMenuLoan.documents.length})</span>
            </button>
          ) : parseFloat(openMenuLoan.loan_amount) >= 30000 ? (
            <button
              className="row-actions-dropdown-item"
              onClick={() => {
                if (isRowMasked(openMenuLoan.id)) return;
                setOpenMenuLoanId(null);
                onOpenPaperworkModal(openMenuLoan);
              }}
              title="Add Paperwork Documents"
            >
              <FileText size={14} color="#818cf8" />
              <span>Add Papers</span>
            </button>
          ) : null}

          <hr className="row-actions-divider" aria-hidden="true" />

          <button
            className="row-actions-dropdown-item danger"
            onClick={() => {
              if (isRowMasked(openMenuLoan.id)) return;
              setOpenMenuLoanId(null);
              onDeleteLoan(openMenuLoan.id);
            }}
            title="Delete loan entry"
          >
            <Trash2 size={14} />
            <span>Delete Loan</span>
          </button>
        </div>,
        document.body
      )}

    </div>
  );
}
