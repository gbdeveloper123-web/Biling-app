export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  firstError?: string;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i;
const PHONE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HSN_REGEX = /^\d{4,8}$/;

export function cleanPhone(raw?: string): string {
  if (!raw) return '';
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function finalizeValidation(errors: Record<string, string>): ValidationResult {
  const keys = Object.keys(errors);
  return {
    valid: keys.length === 0,
    errors,
    firstError: keys.length > 0 ? errors[keys[0]] : undefined,
  };
}

export function validateProductInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  const name = String(data.name ?? '').trim();
  if (!name) {
    errors.name = 'Product name is required.';
  } else if (name.length < 2 || name.length > 120) {
    errors.name = 'Product name must be between 2 and 120 characters.';
  }

  const category = String(data.category ?? '').trim();
  if (!category) {
    errors.category = 'Product category is required.';
  }

  const sellingPrice = Number(data.sellingPrice ?? data.price);
  if (Number.isNaN(sellingPrice) || sellingPrice < 0) {
    errors.sellingPrice = 'Selling price must be a valid non-negative number.';
  } else if (sellingPrice > 100000000) {
    errors.sellingPrice = 'Selling price exceeds maximum allowed limit.';
  }

  const costPrice = Number(data.costPrice ?? 0);
  if (Number.isNaN(costPrice) || costPrice < 0) {
    errors.costPrice = 'Cost price must be a valid non-negative number.';
  }

  if (data.mrp !== undefined && data.mrp !== '' && data.mrp !== null) {
    const mrp = Number(data.mrp);
    if (Number.isNaN(mrp) || mrp < 0) {
      errors.mrp = 'MRP must be a valid non-negative number.';
    } else if (mrp > 0 && sellingPrice > mrp) {
      errors.sellingPrice = 'Selling price cannot exceed MRP.';
    }
  }

  const stock = Number(data.stock ?? 0);
  if (Number.isNaN(stock) || stock < 0) {
    errors.stock = 'Stock quantity cannot be negative.';
  } else if (!Number.isFinite(stock) || stock > 10000000) {
    errors.stock = 'Stock quantity exceeds allowed range.';
  }

  const minStockLevel = Number(data.minStockLevel ?? 0);
  if (Number.isNaN(minStockLevel) || minStockLevel < 0) {
    errors.minStockLevel = 'Minimum stock alert level cannot be negative.';
  }

  const gstRate = Number(data.gstRate ?? 0);
  if (Number.isNaN(gstRate) || gstRate < 0 || gstRate > 28) {
    errors.gstRate = 'GST rate must be between 0% and 28%.';
  }

  const hsnCode = String(data.hsnCode ?? data.hsn ?? '').trim();
  if (hsnCode && !HSN_REGEX.test(hsnCode)) {
    errors.hsnCode = 'HSN/SAC code must be 4 to 8 digits.';
  }

  return finalizeValidation(errors);
}

export function validateCustomerInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  const name = String(data.name ?? '').trim();
  if (!name) {
    errors.name = 'Customer name is required.';
  } else if (name.length < 2 || name.length > 100) {
    errors.name = 'Customer name must be between 2 and 100 characters.';
  }

  const phone = cleanPhone(data.phone);
  if (!phone) {
    errors.phone = '10-digit mobile number is required.';
  } else if (!PHONE_REGEX.test(phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number (starting with 6-9).';
  }

  const email = String(data.email ?? '').trim();
  if (email && !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const gstin = String(data.gstin ?? '').trim().toUpperCase();
  if (gstin && !GSTIN_REGEX.test(gstin)) {
    errors.gstin = 'Invalid GSTIN format (e.g., 27AABCU9603R1ZM).';
  }

  if (data.creditLimit !== undefined && data.creditLimit !== '' && data.creditLimit !== null) {
    const creditLimit = Number(data.creditLimit);
    if (Number.isNaN(creditLimit) || creditLimit < 0) {
      errors.creditLimit = 'Credit limit must be a non-negative amount.';
    }
  }

  return finalizeValidation(errors);
}

export function validateSupplierInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  const name = String(data.name ?? '').trim();
  if (!name) {
    errors.name = 'Supplier / firm name is required.';
  } else if (name.length < 2 || name.length > 120) {
    errors.name = 'Supplier name must be between 2 and 120 characters.';
  }

  const phone = cleanPhone(data.phone);
  if (!phone) {
    errors.phone = 'Supplier 10-digit contact number is required.';
  } else if (!PHONE_REGEX.test(phone)) {
    errors.phone = 'Enter a valid 10-digit Indian phone number.';
  }

  const email = String(data.email ?? '').trim();
  if (email && !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid supplier email address.';
  }

  const gstin = String(data.gstin ?? '').trim().toUpperCase();
  if (gstin && !GSTIN_REGEX.test(gstin)) {
    errors.gstin = 'Invalid Supplier GSTIN format (15 characters).';
  }

  return finalizeValidation(errors);
}

export function validateInvoiceInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  const customerName = String(data.customerName ?? '').trim();
  if (!customerName) {
    errors.customerName = 'Customer name is required for billing.';
  }

  const rawPhone = String(data.customerPhone ?? '').trim();
  if (rawPhone) {
    const phone = cleanPhone(rawPhone);
    if (!PHONE_REGEX.test(phone)) {
      errors.customerPhone = 'Customer phone must be a valid 10-digit mobile number.';
    }
  }

  const gstin = String(data.customerGstin ?? '').trim().toUpperCase();
  if (gstin && !GSTIN_REGEX.test(gstin)) {
    errors.customerGstin = 'Customer GSTIN is invalid.';
  }

  const items = Array.isArray(data.items) ? data.items : [];
  if (items.length === 0) {
    errors.items = 'Invoice must contain at least one item.';
  } else {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice ?? item.sellingPrice ?? 0);
      if (Number.isNaN(qty) || qty <= 0) {
        errors.items = `Item "${item.productName || `#${i + 1}`}" must have quantity greater than 0.`;
        break;
      }
      if (Number.isNaN(price) || price < 0) {
        errors.items = `Item "${item.productName || `#${i + 1}`}" has an invalid unit price.`;
        break;
      }
    }
  }

  const grandTotal = Number(data.grandTotal ?? 0);
  if (Number.isNaN(grandTotal) || grandTotal < 0) {
    errors.grandTotal = 'Invoice grand total cannot be negative.';
  }

  const amountPaid = Number(data.amountPaid ?? 0);
  if (Number.isNaN(amountPaid) || amountPaid < 0) {
    errors.amountPaid = 'Amount paid cannot be negative.';
  } else if (amountPaid > grandTotal + 1) {
    errors.amountPaid = 'Amount paid cannot exceed invoice grand total.';
  }

  return finalizeValidation(errors);
}

export function validatePurchaseInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  const supplierName = String(data.supplierName ?? '').trim();
  if (!supplierName) {
    errors.supplierName = 'Supplier name is required for purchase entry.';
  }

  const invoiceNumber = String(data.invoiceNumber ?? '').trim();
  if (!invoiceNumber) {
    errors.invoiceNumber = 'Supplier bill / invoice number is required.';
  }

  const items = Array.isArray(data.items) ? data.items : [];
  if (items.length === 0) {
    errors.items = 'Purchase entry must include at least one item.';
  } else {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!Number(item.quantity) || Number(item.quantity) <= 0) {
        errors.items = `Item "${item.productName || `#${i + 1}`}" must have quantity > 0.`;
        break;
      }
      if (Number(item.unitPrice) < 0 || Number.isNaN(Number(item.unitPrice))) {
        errors.items = `Item "${item.productName || `#${i + 1}`}" must have a valid purchase rate.`;
        break;
      }
    }
  }

  const grandTotal = Number(data.grandTotal ?? 0);
  if (Number.isNaN(grandTotal) || grandTotal <= 0) {
    errors.grandTotal = 'Purchase grand total must be greater than ₹0.';
  }

  const amountPaid = Number(data.amountPaid ?? 0);
  if (Number.isNaN(amountPaid) || amountPaid < 0) {
    errors.amountPaid = 'Amount paid cannot be negative.';
  } else if (amountPaid > grandTotal + 1) {
    errors.amountPaid = 'Amount paid cannot exceed purchase grand total.';
  }

  return finalizeValidation(errors);
}

export function validatePaymentInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.customerId && !data.supplierId && !data.partyName) {
    errors.party = 'Customer or Supplier selection is required.';
  }

  const amount = Number(data.amount);
  if (Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Payment amount must be greater than ₹0.';
  } else if (amount > 100000000) {
    errors.amount = 'Payment amount exceeds maximum transaction limit.';
  }

  const validTypes = ['credit_given', 'payment_received', 'opening_balance', 'return_adjustment'];
  if (data.type && !validTypes.includes(data.type)) {
    errors.type = 'Invalid payment transaction type.';
  }

  return finalizeValidation(errors);
}

export function validateExpenseInput(data: Record<string, any>): ValidationResult {
  const errors: Record<string, string> = {};

  const category = String(data.category ?? '').trim();
  if (!category) {
    errors.category = 'Expense category is required.';
  }

  const amount = Number(data.amount);
  if (Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Expense amount must be greater than ₹0.';
  } else if (amount > 100000000) {
    errors.amount = 'Expense amount exceeds maximum allowed limit.';
  }

  const description = String(data.description ?? '').trim();
  if (!description) {
    errors.description = 'Expense description / particulars is required.';
  } else if (description.length < 2 || description.length > 250) {
    errors.description = 'Description must be between 2 and 250 characters.';
  }

  const date = String(data.date ?? '').trim();
  if (!date) {
    errors.date = 'Expense date is required.';
  }

  return finalizeValidation(errors);
}

export function validateEntityByType(entityType: string, payload: Record<string, any>): ValidationResult {
  switch (entityType.toLowerCase()) {
    case 'product':
    case 'products':
      return validateProductInput(payload);
    case 'customer':
    case 'customers':
      return validateCustomerInput(payload);
    case 'supplier':
    case 'suppliers':
      return validateSupplierInput(payload);
    case 'invoice':
    case 'invoices':
      return validateInvoiceInput(payload);
    case 'purchase':
    case 'purchases':
      return validatePurchaseInput(payload);
    case 'payment':
    case 'payments':
    case 'khata':
      return validatePaymentInput(payload);
    case 'expense':
    case 'expenses':
      return validateExpenseInput(payload);
    default:
      return { valid: false, errors: { entity: `Unsupported entity type: ${entityType}` }, firstError: `Unsupported entity type: ${entityType}` };
  }
}
