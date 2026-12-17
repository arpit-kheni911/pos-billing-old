export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  total: number;
  note?: string;
  status?: 'cancelled';
}

export type OrderStatus = 'Saved' | 'Printed' | 'Cancelled' | 'Paid';

export interface OrderGstSlab {
  percent: number;
  tax: number;
  cgst: number;
  sgst: number;
  cgstPercent: number;
  sgstPercent: number;
}

export interface Order {
  id?: string;
  orderCode?: string;
  billCode?: string | null;
  businessDate?: string;
  captainName?: string;
  captainId?: string | null;
  orderNo: string;
  orderType: 'Dine In' | 'Delivery' | 'Pickup' | 'Parcel';
  subType: string; // e.g. "TA1", "T-3", "Meeting Table", "Swiggy", "Zomato"
  section?: string; // e.g. "Dine In", "Terrace", "AC", "Online"
  customerPhone?: string;
  customerName?: string;
  customerAddress?: string | null;
  customerGstNo?: string | null;
  noOfPersons?: number | null;
  notes?: string | null;
  paymentType: string; // e.g. "Other [HDFC]", "Cash", "Swiggy", "Zomato"
  myAmount: number;
  tax: number;
  taxPercent?: number;
  taxIncluded?: boolean;
  gstSlabs?: OrderGstSlab[];
  discount: number;
  discountType?: 'flat' | 'percentage';
  discountValue?: number;
  discountReason?: string | null;
  areaDiscountPercent?: number;
  deliveryCharge?: number;
  serviceCharge?: number;
  containerCharge?: number;
  roundOff?: number;
  paidAmount?: number;
  waivedOffAmount?: number;
  payments?: { method: string; amount: number; reference?: string }[];
  grandTotal: number;
  created: string;
  status: OrderStatus;
  items: OrderItem[];
  biller: string;
}

export const mockOrders: Order[] = [
  // Printed Dine-In Bills (matching first screenshot)
  {
    orderNo: '27875',
    orderType: 'Dine In',
    subType: 'TA1',
    section: 'Dine In',
    customerPhone: '',
    customerName: '',
    paymentType: 'Other [HDFC]',
    myAmount: 280.00,
    tax: 14.00,
    discount: 0.00,
    grandTotal: 294.00,
    created: '2026-06-05 21:56:54',
    status: 'Printed',
    biller: 'Biller 1',
    items: [
      { id: '1', name: 'Vietnamese Dessert Coffee', qty: 1, price: 280.00, total: 280.00 }
    ]
  },
  {
    orderNo: '27874',
    orderType: 'Dine In',
    subType: 'T-3',
    section: 'Terrace',
    customerPhone: '',
    customerName: 'harsh',
    paymentType: 'Cash',
    myAmount: 1210.00,
    tax: 60.50,
    discount: 0.00,
    grandTotal: 1270.00,
    created: '2026-06-05 21:51:22',
    status: 'Printed',
    biller: 'Biller 1',
    items: [
      { id: '2', name: 'Whiskey Barrel Tonic', qty: 2, price: 350.00, total: 700.00 },
      { id: '3', name: 'Cold Brew Latte', qty: 1, price: 300.00, total: 300.00 },
      { id: '4', name: 'Iced Americano', qty: 1, price: 210.00, total: 210.00 }
    ]
  },
  {
    orderNo: '27873',
    orderType: 'Dine In',
    subType: 'MEETING TABLE',
    section: 'AC',
    customerPhone: '9313171015',
    customerName: 'Dhruv cafe',
    paymentType: 'Other [HDFC]',
    myAmount: 310.00,
    tax: 7.76,
    discount: 155.00,
    grandTotal: 162.76,
    created: '2026-06-05 21:30:18',
    status: 'Printed',
    biller: 'Biller 2',
    items: [
      { id: '5', name: 'Baristta Special Coffee', qty: 1, price: 290.00, total: 290.00, note: 'Less sugar' },
      { id: '6', name: 'Extra Whipped Cream', qty: 1, price: 20.00, total: 20.00 }
    ]
  },
  {
    orderNo: '27872',
    orderType: 'Dine In',
    subType: '3',
    section: 'AC',
    customerPhone: '8160970183',
    customerName: 'KHANTIL',
    paymentType: 'Other [HDFC]',
    myAmount: 340.00,
    tax: 17.00,
    discount: 0.00,
    grandTotal: 357.00,
    created: '2026-06-05 21:28:02',
    status: 'Printed',
    biller: 'Biller 1',
    items: [
      { id: '7', name: 'Coconut Macha', qty: 1, price: 290.00, total: 290.00 },
      { id: '8', name: 'Extra Shot Espresso', qty: 1, price: 50.00, total: 50.00 }
    ]
  },
  {
    orderNo: '27871',
    orderType: 'Dine In',
    subType: '1',
    section: 'AC',
    customerPhone: '898013137',
    customerName: 'Bunny',
    paymentType: 'Cash',
    myAmount: 935.00,
    tax: 46.76,
    discount: 0.00,
    grandTotal: 981.76,
    created: '2026-06-05 21:20:11',
    status: 'Printed',
    biller: 'Biller 1',
    items: [
      { id: '9', name: 'Enchilada', qty: 1, price: 480.00, total: 480.00 },
      { id: '10', name: 'Cubana Coffee', qty: 1, price: 290.00, total: 290.00 },
      { id: '11', name: 'Frappe Shake', qty: 1, price: 165.00, total: 165.00 }
    ]
  },
  {
    orderNo: '27870',
    orderType: 'Dine In',
    subType: '4',
    section: 'AC',
    customerPhone: '9737519958',
    customerName: 'Vishwa Sanepara',
    paymentType: 'Cash',
    myAmount: 1370.00,
    tax: 0.00,
    discount: 1370.00,
    grandTotal: 0.00,
    created: '2026-06-05 21:09:23',
    status: 'Printed',
    biller: 'Biller 2',
    items: [
      { id: '12', name: 'Enchilada Platter', qty: 2, price: 550.00, total: 1100.00 },
      { id: '13', name: 'Iced Americano', qty: 1, price: 270.00, total: 270.00 }
    ]
  },
  {
    orderNo: '27869',
    orderType: 'Dine In',
    subType: 'T-5',
    section: 'Terrace',
    customerPhone: '9638872488',
    customerName: 'Shrutesh Dhanani',
    paymentType: 'Other [HDFC]',
    myAmount: 470.00,
    tax: 23.50,
    discount: 0.00,
    grandTotal: 493.50,
    created: '2026-06-05 21:08:44',
    status: 'Printed',
    biller: 'Biller 1',
    items: [
      { id: '14', name: 'Milky Strawberry', qty: 1, price: 290.00, total: 290.00 },
      { id: '15', name: 'Vietnamese Dessert Coffee', qty: 1, price: 180.00, total: 180.00 }
    ]
  },
  {
    orderNo: '27868',
    orderType: 'Dine In',
    subType: 'TA1',
    section: 'Dine In',
    customerPhone: '',
    customerName: '',
    paymentType: 'Cash',
    myAmount: 920.00,
    tax: 23.00,
    discount: 460.00,
    grandTotal: 483.00,
    created: '2026-06-05 20:28:06',
    status: 'Printed',
    biller: 'Biller 2',
    items: [
      { id: '16', name: 'Enchilada', qty: 1, price: 480.00, total: 480.00 },
      { id: '17', name: 'Cubana Coffee', qty: 1, price: 290.00, total: 290.00 },
      { id: '18', name: 'Iced Americano', qty: 1, price: 150.00, total: 150.00 }
    ]
  },

  // Paid Delivery/Online Orders (matching second screenshot)
  {
    orderNo: '27750 [Swiggy]',
    orderType: 'Delivery',
    subType: 'Swiggy',
    section: 'Online',
    customerPhone: '',
    customerName: 'Vinay Reddy Kamrej',
    paymentType: 'Swiggy',
    myAmount: 510.00,
    tax: 25.50,
    discount: 0.00,
    grandTotal: 535.50,
    created: '2026-06-03 21:42:39',
    status: 'Paid',
    biller: 'Swiggy API',
    items: [
      { id: '19', name: 'Espresso Tonic (NO FLAVOUR)', qty: 1, price: 270.00, total: 270.00 },
      { id: '20', name: 'Vietnamese Dessert Coffee', qty: 1, price: 240.00, total: 240.00 }
    ]
  },
  {
    orderNo: '27723 [Swiggy]',
    orderType: 'Delivery',
    subType: 'Swiggy',
    section: 'Online',
    customerPhone: '',
    customerName: 'Hrutij',
    paymentType: 'Swiggy',
    myAmount: 390.00,
    tax: 19.50,
    discount: 0.00,
    grandTotal: 409.50,
    created: '2026-06-03 16:06:58',
    status: 'Paid',
    biller: 'Swiggy API',
    items: [
      { id: '21', name: 'Whiskey Barrel Tonic', qty: 1, price: 350.00, total: 350.00 },
      { id: '22', name: 'Extra Shot Espresso', qty: 1, price: 40.00, total: 40.00 }
    ]
  },
  {
    orderNo: '27667 [Zomato]',
    orderType: 'Delivery',
    subType: 'Zomato',
    section: 'Online',
    customerPhone: '',
    customerName: 'jignesh amadavadi',
    paymentType: 'Zomato',
    myAmount: 330.00,
    tax: 16.50,
    discount: 0.00,
    grandTotal: 346.50,
    created: '2026-06-02 16:05:13',
    status: 'Paid',
    biller: 'Zomato API',
    items: [
      { id: '23', name: 'Milky Strawberry', qty: 1, price: 290.00, total: 290.00 },
      { id: '24', name: 'Extra Vanilla Syrup', qty: 1, price: 40.00, total: 40.00 }
    ]
  },
  {
    orderNo: '27613 [Zomato]',
    orderType: 'Delivery',
    subType: 'Zomato',
    section: 'Online',
    customerPhone: '',
    customerName: 'renish vaghasiya',
    paymentType: 'Zomato',
    myAmount: 1010.00,
    tax: 50.50,
    discount: 0.00,
    grandTotal: 1060.50,
    created: '2026-06-01 17:31:12',
    status: 'Paid',
    biller: 'Zomato API',
    items: [
      { id: '25', name: 'Enchilada Platter', qty: 1, price: 550.00, total: 550.00 },
      { id: '26', name: 'Baristta Special Coffee', qty: 1, price: 290.00, total: 290.00 },
      { id: '27', name: 'Iced Americano', qty: 1, price: 170.00, total: 170.00 }
    ]
  },
  {
    orderNo: '27559 [Swiggy]',
    orderType: 'Delivery',
    subType: 'Swiggy',
    section: 'Online',
    customerPhone: '',
    customerName: 'Kartik',
    paymentType: 'Swiggy',
    myAmount: 320.00,
    tax: 16.00,
    discount: 0.00,
    grandTotal: 336.00,
    created: '2026-05-31 20:42:35',
    status: 'Paid',
    biller: 'Swiggy API',
    items: [
      { id: '28', name: 'Vietnamese Dessert Coffee', qty: 1, price: 280.00, total: 280.00 },
      { id: '29', name: 'Extra Whipped Cream', qty: 1, price: 40.00, total: 40.00 }
    ]
  },
  {
    orderNo: '27498 [Swiggy]',
    orderType: 'Delivery',
    subType: 'Swiggy',
    section: 'Online',
    customerPhone: '',
    customerName: 'Dipen',
    paymentType: 'Swiggy',
    myAmount: 320.00,
    tax: 16.00,
    discount: 0.00,
    grandTotal: 336.00,
    created: '2026-05-30 23:15:07',
    status: 'Paid',
    biller: 'Swiggy API',
    items: [
      { id: '30', name: 'Coconut Macha', qty: 1, price: 290.00, total: 290.00 },
      { id: '31', name: 'Extra Marshmallows', qty: 1, price: 30.00, total: 30.00 }
    ]
  },

  // Saved Bills (Drafts, Dine In and Parcel)
  {
    orderNo: '27860',
    orderType: 'Dine In',
    subType: '2',
    section: 'AC',
    customerPhone: '9825612345',
    customerName: 'Kunal Patel',
    paymentType: 'Cash',
    myAmount: 180.00,
    tax: 9.00,
    discount: 0.00,
    grandTotal: 189.00,
    created: '2026-06-05 19:44:12',
    status: 'Saved',
    biller: 'Biller 1',
    items: [
      { id: '32', name: 'Hot Brew Coffee', qty: 1, price: 180.00, total: 180.00 }
    ]
  },
  {
    orderNo: '27855',
    orderType: 'Pickup',
    subType: 'Pickup',
    customerPhone: '9033481234',
    customerName: 'Pooja Shah',
    paymentType: 'Other [UPI]',
    myAmount: 580.00,
    tax: 29.00,
    discount: 50.00,
    grandTotal: 559.00,
    created: '2026-06-05 19:10:00',
    status: 'Saved',
    biller: 'Biller 2',
    items: [
      { id: '33', name: 'Enchilada Platter', qty: 1, price: 550.00, total: 550.00 },
      { id: '34', name: 'Extra Cheese Cup', qty: 1, price: 30.00, total: 30.00 }
    ]
  },

  // Cancelled Bills
  {
    orderNo: '27850',
    orderType: 'Dine In',
    subType: 'T-1',
    section: 'Terrace',
    customerPhone: '9924588776',
    customerName: 'Rohan Sharma',
    paymentType: 'Cash',
    myAmount: 840.00,
    tax: 42.00,
    discount: 0.00,
    grandTotal: 882.00,
    created: '2026-06-05 18:32:15',
    status: 'Cancelled',
    biller: 'Biller 1',
    items: [
      { id: '35', name: 'Whiskey Barrel Tonic', qty: 2, price: 350.00, total: 700.00 },
      { id: '36', name: 'Vietnamese Dessert Coffee', qty: 1, price: 140.00, total: 140.00 }
    ]
  },
  {
    orderNo: '27845 [Zomato]',
    orderType: 'Delivery',
    subType: 'Zomato',
    section: 'Online',
    customerPhone: '',
    customerName: 'Anjali Vora',
    paymentType: 'Zomato',
    myAmount: 290.00,
    tax: 14.50,
    discount: 290.00,
    grandTotal: 0.00,
    created: '2026-06-05 18:02:11',
    status: 'Cancelled',
    biller: 'Zomato API',
    items: [
      { id: '37', name: 'Baristta Special Coffee', qty: 1, price: 290.00, total: 290.00 }
    ]
  }
];
