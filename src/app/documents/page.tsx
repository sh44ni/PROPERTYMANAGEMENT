'use client';

import { useState, useRef, useMemo, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import {
    Upload,
    FileText,
    File,
    Image,
    FileSpreadsheet,
    Trash2,
    Download,
    Search,
    Filter,
    X,
    Loader2,
    CheckCircle,
    AlertCircle,
    ChevronDown,
    FolderOpen,
    Calendar,
    ArrowUpCircle,
    ArrowDownCircle,
    PlusCircle,
} from 'lucide-react';

// Document interface
interface Document {
    id: string;
    name: string;
    originalName: string;
    type: string;
    category: string;
    size: number;
    uploadDate: string;
    fileUrl?: string;
    mimeType: string;
}

// Document categories
const documentCategories = [
    { value: 'legal', label: 'Legal Document' },
    { value: 'rental_agreement', label: 'Rental Agreement' },
    { value: 'sale_contract', label: 'Sale Contract' },
    { value: 'invoice', label: 'Invoice' },
    { value: 'receipt', label: 'Receipt' },
    { value: 'id_document', label: 'ID Document' },
    { value: 'property_deed', label: 'Property Deed' },
    { value: 'insurance', label: 'Insurance' },
    { value: 'tax', label: 'Tax Document' },
    { value: 'correspondence', label: 'Correspondence' },
    { value: 'other', label: 'Other' },
];

export default function DocumentsPage() {
    const { t, language } = useLanguage();
    const [documents, setDocuments] = useState<Document[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deletingDocument, setDeletingDocument] = useState<Document | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Upload form state
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [documentName, setDocumentName] = useState('');
    const [documentCategory, setDocumentCategory] = useState('other');
    const [uploadErrors, setUploadErrors] = useState<Record<string, boolean>>({});
    const [shakeForm, setShakeForm] = useState(false);
    const [shakeTransactionForm, setShakeTransactionForm] = useState(false);

    // Transaction dialog state
    const [isTransactionOpen, setIsTransactionOpen] = useState(false);
    const [isLoggingTransaction, setIsLoggingTransaction] = useState(false);
    const [txForm, setTxForm] = useState({
        category: 'income',
        type: 'rent_payment',
        amount: '',
        paidBy: '',
        paymentMethod: 'cash',
        date: new Date().toISOString().split('T')[0],
        description: '',
        reference: '',
    });
    const [txErrors, setTxErrors] = useState<Record<string, boolean>>({});

    const transactionTypes = {
        income: [
            { value: 'rent_payment', label: 'Rent Payment' },
            { value: 'deposit', label: 'Deposit' },
            { value: 'sale_payment', label: 'Sale Payment' },
            { value: 'commission', label: 'Commission' },
            { value: 'service_charge', label: 'Service Charge' },
            { value: 'other_income', label: 'Other Income' },
        ],
        expense: [
            { value: 'maintenance', label: 'Maintenance' },
            { value: 'utilities', label: 'Utilities' },
            { value: 'insurance', label: 'Insurance' },
            { value: 'management_fee', label: 'Management Fee' },
            { value: 'owner_payment', label: 'Owner Payment' },
            { value: 'tax', label: 'Tax / Fees' },
            { value: 'other_expense', label: 'Other Expense' },
        ],
    };

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Toast state
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // Fetch documents from API
    const fetchDocuments = async () => {
        try {
            setLoading(true);
            const response = await fetch('/api/documents');
            const result = await response.json();
            if (result.data) {
                const transformedDocs: Document[] = result.data.map((d: any) => ({
                    id: d.id,
                    name: d.name || d.title || 'Untitled',
                    originalName: d.originalName || d.fileName || '',
                    type: d.type || 'file',
                    category: d.category || 'other',
                    size: d.size || 0,
                    uploadDate: d.uploadDate || d.createdAt ? new Date(d.uploadDate || d.createdAt).toISOString().split('T')[0] : '',
                    fileUrl: d.fileUrl || '',
                    mimeType: d.mimeType || 'application/octet-stream',
                }));
                setDocuments(transformedDocs);
            }
        } catch (error) {
            console.error('Error fetching documents:', error);
            showToast('Failed to load documents', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    // Handle log transaction
    const handleLogTransaction = async () => {
        const errors: Record<string, boolean> = {};
        if (!txForm.amount || parseFloat(txForm.amount) <= 0) errors.amount = true;
        if (!txForm.paidBy.trim()) errors.paidBy = true;

        setTxErrors(errors);
        if (Object.keys(errors).length > 0) {
            setShakeTransactionForm(true);
            setTimeout(() => setShakeTransactionForm(false), 500);
            return;
        }

        setIsLoggingTransaction(true);
        try {
            const res = await fetch('/api/transactions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    category: txForm.category,
                    type: txForm.type,
                    amount: parseFloat(txForm.amount),
                    paidBy: txForm.paidBy.trim(),
                    paymentMethod: txForm.paymentMethod,
                    date: txForm.date || new Date().toISOString(),
                    description: txForm.description || null,
                    reference: txForm.reference || null,
                }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Failed to log transaction');
            }

            const result = await res.json();
            showToast(`Transaction ${result.data?.transactionNo || ''} logged successfully`);
            setIsTransactionOpen(false);
            setTxForm({
                category: 'income',
                type: 'rent_payment',
                amount: '',
                paidBy: '',
                paymentMethod: 'cash',
                date: new Date().toISOString().split('T')[0],
                description: '',
                reference: '',
            });
            setTxErrors({});
        } catch (error: any) {
            showToast(error.message || 'Failed to log transaction', 'error');
        } finally {
            setIsLoggingTransaction(false);
        }
    };

    // Filter documents
    const filteredDocuments = useMemo(() => {
        return documents.filter(doc => {
            const matchesSearch = !searchQuery ||
                doc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                doc.originalName.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = categoryFilter === 'all' || doc.category === categoryFilter;
            return matchesSearch && matchesCategory;
        });
    }, [documents, searchQuery, categoryFilter]);

    // Format file size
    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    // Format date
    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    // Get file icon
    const getFileIcon = (type: string) => {
        switch (type) {
            case 'pdf':
                return <FileText className="h-5 w-5 text-red-500" />;
            case 'image':
            case 'jpg':
            case 'png':
                return <Image className="h-5 w-5 text-blue-500" />;
            case 'xlsx':
            case 'xls':
            case 'csv':
                return <FileSpreadsheet className="h-5 w-5 text-green-500" />;
            default:
                return <File className="h-5 w-5 text-gray-500" />;
        }
    };

    // Get category label
    const getCategoryLabel = (category: string) => {
        return documentCategories.find(c => c.value === category)?.label || category;
    };

    // Handle file selection
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            // Auto-populate name from filename (without extension)
            const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
            setDocumentName(nameWithoutExt);
            if (uploadErrors.file) {
                setUploadErrors({ ...uploadErrors, file: false });
            }
        }
    };

    // Handle upload
    const handleUpload = async () => {
        const errors: Record<string, boolean> = {};
        if (!selectedFile) errors.file = true;
        if (!documentName.trim()) errors.name = true;

        setUploadErrors(errors);
        if (Object.keys(errors).length > 0) {
            setShakeForm(true);
            setTimeout(() => setShakeForm(false), 500);
            return;
        }

        setIsUploading(true);

        try {
            // Create FormData for file upload
            const formData = new FormData();
            formData.append('file', selectedFile!);
            formData.append('name', documentName.trim());
            formData.append('category', documentCategory);

            const response = await fetch('/api/documents', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to upload document');
            }

            showToast(`"${documentName}" uploaded successfully`);
            setSelectedFile(null);
            setDocumentName('');
            setDocumentCategory('other');
            setIsUploadOpen(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
            fetchDocuments();
        } catch (error: any) {
            showToast(error.message || 'Failed to upload document', 'error');
        } finally {
            setIsUploading(false);
        }
    };

    // Handle delete
    const handleDelete = async () => {
        if (!deletingDocument) return;

        setIsDeleting(true);
        try {
            const response = await fetch(`/api/documents?id=${deletingDocument.id}`, {
                method: 'DELETE',
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete document');
            }

            showToast('Document deleted');
            setIsDeleteOpen(false);
            setDeletingDocument(null);
            fetchDocuments();
        } catch (error: any) {
            showToast(error.message || 'Failed to delete document', 'error');
        } finally {
            setIsDeleting(false);
        }
    };

    // Handle download
    const handleDownload = async (doc: Document) => {
        try {
            // Use the API route to serve the file (works regardless of storage location)
            const downloadUrl = `/api/documents/${doc.id}`;
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = doc.originalName || doc.name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast(`Downloading "${doc.name}"...`);
        } catch (error) {
            showToast('Failed to download document', 'error');
        }
    };

    // Stats
    const stats = useMemo(() => {
        const totalSize = documents.reduce((sum, d) => sum + d.size, 0);
        return {
            total: documents.length,
            totalSize: formatFileSize(totalSize),
        };
    }, [documents]);

    return (
        <DashboardLayout>
            <div className="space-y-6">
                {/* Toast */}
                {toast && (
                    <div className={`fixed top-4 right-4 z-[100] px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-in slide-in-from-right ${toast.type === 'success' ? 'bg-green-600' : 'bg-destructive'
                        } text-white`}>
                        {toast.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                        {toast.message}
                    </div>
                )}

                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">{t.documents.title}</h1>
                        <p className="text-sm text-muted-foreground">
                            {stats.total} document{stats.total !== 1 ? 's' : ''} • {stats.totalSize} total
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            onClick={() => setIsTransactionOpen(true)}
                            variant="outline"
                            className="border-[#cea26e] text-[#cea26e] hover:bg-[#cea26e]/10"
                        >
                            <PlusCircle className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                            Log Transaction
                        </Button>
                        <Button
                            onClick={() => setIsUploadOpen(true)}
                            className="bg-[#cea26e] hover:bg-[#b8915f] text-white"
                        >
                            <Upload className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
                            {t.documents.uploadDocument}
                        </Button>
                    </div>
                </div>

                {/* Search and Filter */}
                <Card className="p-4 shadow-sm border-0">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground rtl:left-auto rtl:right-3" />
                            <Input
                                placeholder={`${t.common.search}...`}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="ltr:pl-9 rtl:pr-9"
                            />
                        </div>
                        <div className="relative min-w-[180px]">
                            <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="w-full pl-9 pr-8 py-2 rounded-md border border-border bg-background text-sm appearance-none cursor-pointer"
                            >
                                <option value="all">{t.documents.allCategories}</option>
                                {documentCategories.map(cat => (
                                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                                ))}
                            </select>
                            <ChevronDown className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                        </div>
                    </div>
                </Card>

                {/* Documents List */}
                {filteredDocuments.length === 0 ? (
                    <Card className="p-8 shadow-sm border-0 text-center">
                        <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-muted-foreground">
                            {documents.length === 0 ? t.documents.noDocuments : t.common.noResults}
                        </p>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {filteredDocuments.map(doc => (
                            <Card key={doc.id} className="p-4 shadow-sm border-0 hover:shadow-md transition-shadow">
                                <div className="flex items-center gap-4">
                                    {/* File Icon */}
                                    <div className="p-3 rounded-lg bg-muted">
                                        {getFileIcon(doc.type)}
                                    </div>

                                    {/* Document Info */}
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-semibold truncate">{doc.name}</h3>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                                            <span className="inline-flex items-center gap-1">
                                                <span className="px-2 py-0.5 rounded text-xs bg-[#cea26e]/10 text-[#cea26e] font-medium">
                                                    {getCategoryLabel(doc.category)}
                                                </span>
                                            </span>
                                            <span>{formatFileSize(doc.size)}</span>
                                            <span className="inline-flex items-center gap-1">
                                                <Calendar className="h-3 w-3" />
                                                {formatDate(doc.uploadDate)}
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground truncate mt-1">
                                            {doc.originalName}
                                        </p>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => handleDownload(doc)}
                                            className="p-2 hover:bg-muted rounded-lg transition-colors"
                                            title="Download"
                                        >
                                            <Download className="h-4 w-4 text-muted-foreground" />
                                        </button>
                                        <button
                                            onClick={() => {
                                                setDeletingDocument(doc);
                                                setIsDeleteOpen(true);
                                            }}
                                            className="p-2 hover:bg-destructive/10 rounded-lg transition-colors"
                                            title="Delete"
                                        >
                                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                                        </button>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}

                {/* Upload Dialog */}
                <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>{t.documents.uploadDocument}</DialogTitle>
                        </DialogHeader>
                        <div className={`space-y-4 ${shakeForm ? 'animate-shake' : ''}`}>
                            {/* File Input */}
                            <div>
                                <label className="text-sm font-medium mb-1.5 block">Select File *</label>
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${uploadErrors.file ? 'border-destructive bg-destructive/5' :
                                        selectedFile ? 'border-[#cea26e] bg-[#cea26e]/5' : 'border-border hover:border-[#cea26e]/50'
                                        }`}
                                >
                                    {selectedFile ? (
                                        <div className="flex items-center justify-center gap-3">
                                            {getFileIcon(selectedFile.name.split('.').pop() || '')}
                                            <div className="text-left">
                                                <p className="font-medium text-sm">{selectedFile.name}</p>
                                                <p className="text-xs text-muted-foreground">{formatFileSize(selectedFile.size)}</p>
                                            </div>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedFile(null);
                                                    setDocumentName('');
                                                    if (fileInputRef.current) fileInputRef.current.value = '';
                                                }}
                                                className="p-1 hover:bg-muted rounded"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                            <p className="text-sm text-muted-foreground">
                                                Click to select a file
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                PDF, Word, Excel, Images
                                            </p>
                                        </>
                                    )}
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif"
                                />
                            </div>

                            {/* Document Name */}
                            <div>
                                <label className="text-sm font-medium mb-1.5 block">Document Name *</label>
                                <Input
                                    value={documentName}
                                    onChange={(e) => {
                                        setDocumentName(e.target.value);
                                        if (uploadErrors.name) setUploadErrors({ ...uploadErrors, name: false });
                                    }}
                                    placeholder="Enter document name"
                                    className={uploadErrors.name ? 'border-destructive' : ''}
                                />
                                <p className="text-xs text-muted-foreground mt-1">
                                    Auto-filled from filename. Edit if needed.
                                </p>
                            </div>

                            {/* Category */}
                            <div>
                                <label className="text-sm font-medium mb-1.5 block">Document Type</label>
                                <select
                                    value={documentCategory}
                                    onChange={(e) => setDocumentCategory(e.target.value)}
                                    className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm"
                                >
                                    {documentCategories.map(cat => (
                                        <option key={cat.value} value={cat.value}>{cat.label}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <DialogFooter className="mt-6">
                            <Button variant="outline" onClick={() => setIsUploadOpen(false)} disabled={isUploading}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handleUpload}
                                disabled={isUploading}
                                className="bg-[#cea26e] hover:bg-[#b8915f]"
                            >
                                {isUploading ? (
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                    <Upload className="h-4 w-4 mr-2" />
                                )}
                                Upload
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Delete Confirmation */}
                <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>Delete Document</DialogTitle>
                        </DialogHeader>
                        <p className="text-muted-foreground">
                            Are you sure you want to delete <span className="font-semibold text-foreground">"{deletingDocument?.name}"</span>? This action cannot be undone.
                        </p>
                        <DialogFooter className="mt-4">
                            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>Cancel</Button>
                            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Log Transaction Dialog */}
                <Dialog open={isTransactionOpen} onOpenChange={setIsTransactionOpen}>
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <PlusCircle className="h-5 w-5 text-[#cea26e]" />
                                Log Transaction
                            </DialogTitle>
                        </DialogHeader>
                        <div className={`space-y-4 ${shakeTransactionForm ? 'animate-shake' : ''}`}>

                            {/* Category toggle */}
                            <div>
                                <label className="text-sm font-medium mb-2 block">Category</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setTxForm({ ...txForm, category: 'income', type: 'rent_payment' })}
                                        className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 text-sm font-medium transition-colors ${
                                            txForm.category === 'income'
                                                ? 'border-green-500 bg-green-500/10 text-green-600'
                                                : 'border-border text-muted-foreground hover:border-green-400'
                                        }`}
                                    >
                                        <ArrowUpCircle className="h-4 w-4" /> Income
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTxForm({ ...txForm, category: 'expense', type: 'maintenance' })}
                                        className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 text-sm font-medium transition-colors ${
                                            txForm.category === 'expense'
                                                ? 'border-red-500 bg-red-500/10 text-red-600'
                                                : 'border-border text-muted-foreground hover:border-red-400'
                                        }`}
                                    >
                                        <ArrowDownCircle className="h-4 w-4" /> Expense
                                    </button>
                                </div>
                            </div>

                            {/* Type */}
                            <div>
                                <label className="text-sm font-medium mb-1.5 block">Transaction Type</label>
                                <select
                                    value={txForm.type}
                                    onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                                    className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm"
                                >
                                    {transactionTypes[txForm.category as 'income' | 'expense'].map(t => (
                                        <option key={t.value} value={t.value}>{t.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                {/* Amount */}
                                <div>
                                    <label className="text-sm font-medium mb-1.5 block">Amount (OMR) *</label>
                                    <Input
                                        type="number"
                                        step="0.001"
                                        min="0"
                                        value={txForm.amount}
                                        onChange={(e) => {
                                            setTxForm({ ...txForm, amount: e.target.value });
                                            if (txErrors.amount) setTxErrors({ ...txErrors, amount: false });
                                        }}
                                        placeholder="0.000"
                                        className={txErrors.amount ? 'border-destructive' : ''}
                                    />
                                </div>

                                {/* Date */}
                                <div>
                                    <label className="text-sm font-medium mb-1.5 block">Date</label>
                                    <Input
                                        type="date"
                                        value={txForm.date}
                                        onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                                    />
                                </div>
                            </div>

                            {/* Paid By */}
                            <div>
                                <label className="text-sm font-medium mb-1.5 block">Paid By / Received From *</label>
                                <Input
                                    value={txForm.paidBy}
                                    onChange={(e) => {
                                        setTxForm({ ...txForm, paidBy: e.target.value });
                                        if (txErrors.paidBy) setTxErrors({ ...txErrors, paidBy: false });
                                    }}
                                    placeholder="Name of payer or payee"
                                    className={txErrors.paidBy ? 'border-destructive' : ''}
                                />
                            </div>

                            {/* Payment Method */}
                            <div>
                                <label className="text-sm font-medium mb-1.5 block">Payment Method</label>
                                <select
                                    value={txForm.paymentMethod}
                                    onChange={(e) => setTxForm({ ...txForm, paymentMethod: e.target.value })}
                                    className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm"
                                >
                                    <option value="cash">Cash</option>
                                    <option value="bank_transfer">Bank Transfer</option>
                                    <option value="cheque">Cheque</option>
                                    <option value="card">Card</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                {/* Reference */}
                                <div>
                                    <label className="text-sm font-medium mb-1.5 block">Reference No.</label>
                                    <Input
                                        value={txForm.reference}
                                        onChange={(e) => setTxForm({ ...txForm, reference: e.target.value })}
                                        placeholder="Cheque / transfer ref."
                                    />
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="text-sm font-medium mb-1.5 block">Description</label>
                                    <Input
                                        value={txForm.description}
                                        onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
                                        placeholder="Optional note"
                                    />
                                </div>
                            </div>

                            {/* Summary preview */}
                            {txForm.amount && parseFloat(txForm.amount) > 0 && (
                                <div className={`rounded-lg p-3 text-sm font-medium flex items-center gap-2 ${
                                    txForm.category === 'income'
                                        ? 'bg-green-500/10 text-green-700 border border-green-200'
                                        : 'bg-red-500/10 text-red-700 border border-red-200'
                                }`}>
                                    {txForm.category === 'income'
                                        ? <ArrowUpCircle className="h-4 w-4 flex-shrink-0" />
                                        : <ArrowDownCircle className="h-4 w-4 flex-shrink-0" />
                                    }
                                    {txForm.category === 'income' ? 'Receiving' : 'Paying'} OMR {parseFloat(txForm.amount).toFixed(3)}
                                    {' '}via {txForm.paymentMethod.replace('_', ' ')}
                                    {txForm.paidBy ? ` • ${txForm.paidBy}` : ''}
                                </div>
                            )}
                        </div>
                        <DialogFooter className="mt-6">
                            <Button variant="outline" onClick={() => setIsTransactionOpen(false)} disabled={isLoggingTransaction}>Cancel</Button>
                            <Button
                                onClick={handleLogTransaction}
                                disabled={isLoggingTransaction}
                                className={txForm.category === 'income' ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-[#cea26e] hover:bg-[#b8915f] text-white'}
                            >
                                {isLoggingTransaction ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <PlusCircle className="h-4 w-4 mr-2" />}
                                Log Transaction
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </DashboardLayout>
    );
}
