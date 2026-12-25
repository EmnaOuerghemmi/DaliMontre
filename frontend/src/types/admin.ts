import type { Address, Gender, OrderStatus, Spec, StoredImage } from './api';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface DashboardOverview {
  orders: { total: number; byStatus: Partial<Record<OrderStatus, number>> };
  revenue: { confirmed: string; delivered: string };
  customers: number;
  products: { total: number; outOfStock: number; lowStock: number };
  pendingReports: number;
  latestOrders: { id: string; number: string; firstName: string; lastName: string; governorate: string; total: string; status: OrderStatus; createdAt: string }[];
  topProducts: { id: string; name: string; image: string | null; quantity: number; revenue: string }[];
}
export interface SalesPoint {
  date: string;
  orders: number;
  revenue: string;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  sku: string;
  gender: Gender;
  price: string;
  salePrice: string | null;
  stock: number;
  specs: Spec[];
  isPublished: boolean;
  soldCount: number;
  categoryId: string;
  brandId: string;
  categoryName: string;
  brandName: string;
  images: { id: string; url: string; publicId: string | null; alt: string | null }[];
  variants: { id: string; name: string; colorHex: string | null; sku: string; priceDelta: string; stock: number; isActive: boolean }[];
}

export interface AdminTaxonomy {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  imagePublicId: string | null;
  position: number;
  isActive: boolean;
  productCount: number;
}

export interface Customer extends Person {
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  orderCount: number;
  lastOrderAt: string | null;
  totalSpent: string;
}
export interface CustomerDetail extends Customer {
  addresses: Address[];
  cancelledCount: number;
  _count: { reviews: number; posts: number };
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string;
  isHidden: boolean;
  createdAt: string;
  user: Person;
  product: { id: string; name: string; slug: string };
}

export interface AdminPost {
  id: string;
  title: string;
  content: string;
  images: StoredImage[];
  isHidden: boolean;
  createdAt: string;
  author: Person;
  _count: { likes: number; comments: number; reports: number };
}
export interface AdminComment {
  id: string;
  content: string;
  isHidden: boolean;
  createdAt: string;
  author: Person;
  post: { id: string; title: string };
}
export interface AdminReport {
  id: string;
  reason: 'SPAM' | 'OFFENSIVE' | 'OFF_TOPIC' | 'OTHER';
  details: string | null;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  handledAt: string | null;
  reporter: Person;
  handledBy: Person | null;
  post: { id: string; title: string; content: string; isHidden: boolean; author: Person };
}

export interface EmailLogEntry {
  id: string;
  type: string;
  recipient: string;
  subject: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  createdAt: string;
}
