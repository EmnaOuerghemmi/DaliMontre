/** Formes renvoyées par l'API. Les montants sont des chaînes à trois décimales, par exemple « 129.900 ». */
export interface Paginated<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export type Role = 'CUSTOMER' | 'ADMIN';
export type Gender = 'WOMEN' | 'MEN' | 'UNISEX';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
}

export interface Taxonomy {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
}

interface NamedRef {
  name: string;
  slug: string;
}

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  gender: Gender;
  price: string;
  salePrice: string | null;
  effectivePrice: string;
  inStock: boolean;
  hasVariants: boolean;
  hasSales: boolean;
  ratingAverage: number;
  ratingCount: number;
  images: { url: string; alt: string | null }[];
  brand: NamedRef;
  category: NamedRef;
}

export interface Spec {
  label: string;
  value: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  colorHex: string | null;
  sku: string;
  stock: number;
  price: string;
  effectivePrice: string;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  sku: string;
  gender: Gender;
  price: string;
  salePrice: string | null;
  effectivePrice: string;
  stock: number;
  specs: Spec[];
  ratingAverage: number;
  ratingCount: number;
  images: { id: string; url: string; alt: string | null }[];
  brand: NamedRef;
  category: NamedRef;
  variants: ProductVariant[];
}

export type CartIssue = 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | null;

export interface CartItem {
  id: string;
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  brandName: string;
  imageUrl: string | null;
  quantity: number;
  maxQuantity: number;
  unitPrice: string;
  lineTotal: string;
  issue: CartIssue;
}

export interface Cart {
  items: CartItem[];
  count: number;
  subtotal: string;
  shippingFee: string;
  total: string;
  freeShippingThreshold: string | null;
  canCheckout: boolean;
}

export interface Address {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  line: string;
  governorate: string;
  city: string;
  postalCode: string | null;
  isDefault: boolean;
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  createdAt: string;
  note: string | null;
  changedBy?: string | null;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  paymentMethod: 'CASH_ON_DELIVERY';
  createdAt: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  addressLine: string;
  governorate: string;
  city: string;
  postalCode: string | null;
  note: string | null;
  subtotal: string;
  shippingFee: string;
  total: string;
  items: {
    id: string;
    productId: string | null;
    slug: string | null;
    name: string;
    variantName: string | null;
    sku: string;
    imageUrl: string | null;
    unitPrice: string;
    quantity: number;
    lineTotal: string;
  }[];
  history: OrderHistoryEntry[];
}

export interface AdminOrder extends Order {
  userId: string | null;
  allowedTransitions: OrderStatus[];
}

export interface Review {
  id: string;
  rating: number;
  comment: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}
export interface ReviewPage extends Paginated<Review> {
  distribution: { rating: number; count: number }[];
}
export interface ReviewHighlight {
  id: string;
  rating: number;
  comment: string;
  author: string;
  createdAt: string;
  product: NamedRef;
}
export interface MyReview {
  review: { id: string; rating: number; comment: string; isHidden: boolean } | null;
  canReview: boolean;
}

export interface StoredImage {
  url: string;
  publicId: string;
}

export interface Post {
  id: string;
  title: string;
  content: string;
  images: StoredImage[];
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string };
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isMine: boolean;
}
export interface PostComment {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; name: string };
  isMine: boolean;
}

export interface AppNotification {
  id: string;
  type: 'ORDER_STATUS' | 'NEW_ORDER' | 'COMMUNITY_REPORT';
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  logoUrl: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  legalName: string | null;
  taxId: string | null;
  tradeRegister: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  heroTitle: string;
  heroText: string;
  heroImageUrl: string | null;
  shippingFee: string;
  freeShippingThreshold: string | null;
  deliveryInfo: string;
  newsletterEnabled: boolean;
  newsletterText: string;
}

export interface AdminSettings extends StoreSettings {
  logoPublicId: string | null;
  heroImagePublicId: string | null;
  emailsEnabled: boolean;
  emailFromName: string;
  emailReplyTo: string | null;
  adminAlertEmail: string | null;
}
