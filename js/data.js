/* ============================================================
   BookHive — Fake Data Layer
   All data lives in memory; optional persistence via localStorage.
   ============================================================ */

const DB_KEY = 'bookhive_db_v1';
const SETTINGS_KEY = 'bookhive_settings_v1';

/* ---------- ALL ROLES ---------- */
const ROLES = {
  SUPER_ADMIN: 'super_admin',
  BRANCH_ADMIN: 'branch_admin',
  SUB_BRANCH_ADMIN: 'sub_branch_admin',
  STAFF: 'staff'
};

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  branch_admin: 'Branch Admin',
  sub_branch_admin: 'Sub-Branch Admin',
  staff: 'Staff'
};

/* ---------- ALL PERMISSIONS ---------- */
const PERMISSION_GROUPS = {
  'Books':       ['book.view', 'book.create', 'book.update', 'book.delete'],
  'Authors':     ['author.view', 'author.create', 'author.update', 'author.delete'],
  'Translators': ['translator.view', 'translator.create', 'translator.update', 'translator.delete'],
  'Categories':  ['category.view', 'category.create', 'category.update', 'category.delete'],
  'Members':     ['member.view', 'member.create', 'member.update', 'member.delete'],
  'Bookings':    ['booking.view', 'booking.create', 'booking.update', 'booking.delete',
                  'booking.return', 'booking.extend', 'booking.cancel'],
  'Branches':    ['branch.view', 'branch.create', 'branch.update', 'branch.delete', 'sub_branch.create'],
  'Staff':       ['staff.view', 'staff.create', 'staff.update', 'staff.delete', 'staff.assign_permission'],
  'Stock':       ['stock.view', 'stock.add', 'stock.update', 'stock.transfer', 'stock.adjust', 'stock.view_movement'],
  'Sales':       ['sale.view', 'sale.create', 'sale.refund', 'sale.discount', 'sale.invoice'],
  'Events':      ['event.view', 'event.create', 'event.update', 'event.delete',
                  'event.transfer_books', 'event.sell_books', 'event.return_books'],
  'Reports':     ['report.view', 'report.sales', 'report.stock', 'report.branch',
                  'report.event', 'report.booking', 'report.member'],
  'Settings':    ['settings.view', 'settings.update'],
  'Logs':        ['logs.view']
};

const ALL_PERMISSIONS = Object.values(PERMISSION_GROUPS).flat();

/* ---------- DEFAULT FAKE DATA ---------- */
function defaultData() {
  return {
    branches: [
      // ---- Main branches ----
      { id: 'B001', name: 'Erbil Main Branch', type: 'main', parentBranchId: null,
        address: '100m Road, Erbil, Kurdistan', phone: '+964-750-100-0001', email: 'erbil@bookhive.io',
        adminName: 'Lara Hassan', adminEmail: 'branchadmin@example.com', status: 'active', createdAt: '2024-01-15' },
      { id: 'B002', name: 'Sulaymaniyah Main Branch', type: 'main', parentBranchId: null,
        address: 'Salim Street, Sulaymaniyah', phone: '+964-770-200-0002', email: 'suli@bookhive.io',
        adminName: 'Hawar Karim', adminEmail: 'suli.admin@example.com', status: 'active', createdAt: '2024-02-08' },
      { id: 'B003', name: 'Duhok Main Branch', type: 'main', parentBranchId: null,
        address: 'Nawroz Street, Duhok', phone: '+964-751-300-0003', email: 'duhok@bookhive.io',
        adminName: 'Bahar Saleh', adminEmail: 'duhok.admin@example.com', status: 'active', createdAt: '2024-03-22' },
      // ---- Sub-branches ----
      { id: 'B004', name: 'Ankawa Sub Branch', type: 'sub', parentBranchId: 'B001',
        address: 'Ankawa Center, Erbil', phone: '+964-750-101-0001', email: 'ankawa@bookhive.io',
        adminName: 'Ranj Hussein', adminEmail: 'subadmin@example.com', status: 'active', createdAt: '2024-04-01' },
      { id: 'B005', name: 'Family Mall Sub Branch', type: 'sub', parentBranchId: 'B001',
        address: 'Family Mall, Erbil', phone: '+964-750-102-0001', email: 'family@bookhive.io',
        adminName: 'Sara Ali', adminEmail: 'family.admin@example.com', status: 'active', createdAt: '2024-05-10' },
      { id: 'B006', name: 'Bakhtiari Sub Branch', type: 'sub', parentBranchId: 'B002',
        address: 'Bakhtiari, Sulaymaniyah', phone: '+964-770-201-0002', email: 'bakhtiari@bookhive.io',
        adminName: 'Aram Tahir', adminEmail: 'bakhtiari.admin@example.com', status: 'active', createdAt: '2024-06-12' },
      { id: 'B007', name: 'Zakho Sub Branch', type: 'sub', parentBranchId: 'B003',
        address: 'Main Road, Zakho', phone: '+964-751-301-0003', email: 'zakho@bookhive.io',
        adminName: 'Dilshad Omar', adminEmail: 'zakho.admin@example.com', status: 'inactive', createdAt: '2024-07-19' }
    ],

    users: [
      { id: 'U001', name: 'Aram Mahmood', email: 'superadmin@example.com', password: '123456',
        role: 'super_admin', branchId: null, permissions: [...ALL_PERMISSIONS],
        phone: '+964-750-900-0001', status: 'active', createdAt: '2024-01-01' },
      { id: 'U002', name: 'Lara Hassan', email: 'branchadmin@example.com', password: '123456',
        role: 'branch_admin', branchId: 'B001', permissions: [...ALL_PERMISSIONS],
        phone: '+964-750-900-0002', status: 'active', createdAt: '2024-01-15' },
      { id: 'U003', name: 'Ranj Hussein', email: 'subadmin@example.com', password: '123456',
        role: 'sub_branch_admin', branchId: 'B004', permissions: ALL_PERMISSIONS.filter(p => p !== 'sub_branch.create'),
        phone: '+964-750-900-0003', status: 'active', createdAt: '2024-04-02' },
      { id: 'U004', name: 'Noor Salim', email: 'staff@example.com', password: '123456',
        role: 'staff', branchId: 'B001',
        permissions: ['book.view', 'sale.view', 'sale.create', 'stock.view', 'event.view',
                      'member.view', 'booking.view'],
        phone: '+964-750-900-0004', status: 'active', createdAt: '2024-05-04' },
      { id: 'U005', name: 'Karzan Jamal', email: 'karzan@example.com', password: '123456',
        role: 'staff', branchId: 'B004',
        permissions: ['book.view', 'sale.view', 'stock.view', 'booking.view', 'booking.create',
                      'booking.return', 'member.view'],
        phone: '+964-750-900-0005', status: 'active', createdAt: '2024-06-10' },
      { id: 'U006', name: 'Shilan Yousif', email: 'shilan@example.com', password: '123456',
        role: 'staff', branchId: 'B002',
        permissions: ['book.view', 'sale.view', 'sale.create', 'stock.view',
                      'member.view', 'member.create', 'booking.view', 'booking.create'],
        phone: '+964-770-900-0006', status: 'active', createdAt: '2024-07-22' },
      { id: 'U007', name: 'Hawar Karim', email: 'suli.admin@example.com', password: '123456',
        role: 'branch_admin', branchId: 'B002', permissions: [...ALL_PERMISSIONS],
        phone: '+964-770-900-0007', status: 'active', createdAt: '2024-02-08' }
    ],

    authors: [
      { id: 'A001', name: 'Sherko Bekas', nationality: 'Kurdish', dateOfBirth: '1940-05-02',
        biography: 'Renowned Kurdish poet known for free-verse poetry and social commentary.', status: 'active' },
      { id: 'A002', name: 'Khaled Hosseini', nationality: 'Afghan-American', dateOfBirth: '1965-03-04',
        biography: 'Author of The Kite Runner and A Thousand Splendid Suns.', status: 'active' },
      { id: 'A003', name: 'Naguib Mahfouz', nationality: 'Egyptian', dateOfBirth: '1911-12-11',
        biography: 'Nobel Prize winning author of the Cairo Trilogy.', status: 'active' },
      { id: 'A004', name: 'Yashar Kemal', nationality: 'Turkish-Kurdish', dateOfBirth: '1923-10-06',
        biography: 'Internationally acclaimed novelist of the Çukurova region.', status: 'active' },
      { id: 'A005', name: 'Bachtyar Ali', nationality: 'Kurdish', dateOfBirth: '1966-04-12',
        biography: 'Award-winning Kurdish novelist and essayist.', status: 'active' }
    ],

    translators: [
      { id: 'T001', name: 'Reben Hardi', language: 'Kurdish ⇄ English',  nationality: 'Kurdish',
        biography: 'Translates contemporary literature between Kurdish and English.', status: 'active' },
      { id: 'T002', name: 'Mariam Adel', language: 'Arabic ⇄ English', nationality: 'Egyptian',
        biography: 'Specializes in classical Arabic literature.', status: 'active' },
      { id: 'T003', name: 'Hemin Anwar', language: 'English ⇄ Kurdish', nationality: 'Kurdish',
        biography: 'Translator focusing on world literature into Kurdish.', status: 'active' },
      { id: 'T004', name: 'Layla Ozturk', language: 'Turkish ⇄ Kurdish', nationality: 'Turkish',
        biography: 'Renowned translator of Turkish-Kurdish bilingual works.', status: 'active' }
    ],

    categories: [
      { id: 'C001', name: 'Novel',           description: 'Fiction novels and storytelling.', status: 'active' },
      { id: 'C002', name: 'Poetry',          description: 'Poetry collections and verses.', status: 'active' },
      { id: 'C003', name: 'History',         description: 'Historical books and biographies.', status: 'active' },
      { id: 'C004', name: 'Children',        description: 'Children stories and learning books.', status: 'active' },
      { id: 'C005', name: 'Science',         description: 'Science and technology books.', status: 'active' },
      { id: 'C006', name: 'Self-Development',description: 'Personal growth and productivity.', status: 'active' }
    ],

    books: [
      { id: 'BK001', title: 'The Kite Runner', isbn: '978-1594480003', authorId: 'A002', translatorId: 'T003',
        categoryId: 'C001', branchId: 'B001', price: 15.00, language: 'Kurdish',
        description: 'A powerful story of friendship and redemption set in Afghanistan.',
        pages: 372, publicationDate: '2003-05-29', shelfLocation: 'A-12', cover: '📕', status: 'active' },
      { id: 'BK002', title: 'A Thousand Splendid Suns', isbn: '978-1594489501', authorId: 'A002', translatorId: 'T003',
        categoryId: 'C001', branchId: 'B001', price: 18.00, language: 'English',
        description: 'A tale of two women whose lives intersect in Afghanistan.',
        pages: 432, publicationDate: '2007-05-22', shelfLocation: 'A-13', cover: '📗', status: 'active' },
      { id: 'BK003', title: 'Free Bird Poems', isbn: '978-9929101234', authorId: 'A001', translatorId: null,
        categoryId: 'C002', branchId: 'B001', price: 9.50, language: 'Kurdish',
        description: 'Selected free-verse poems by Sherko Bekas.',
        pages: 220, publicationDate: '2010-03-18', shelfLocation: 'B-04', cover: '📘', status: 'active' },
      { id: 'BK004', title: 'Palace Walk', isbn: '978-0385264662', authorId: 'A003', translatorId: 'T002',
        categoryId: 'C001', branchId: 'B002', price: 17.00, language: 'English',
        description: 'First book of the Cairo Trilogy by Naguib Mahfouz.',
        pages: 498, publicationDate: '1956-01-01', shelfLocation: 'C-01', cover: '📙', status: 'active' },
      { id: 'BK005', title: 'Memed, My Hawk', isbn: '978-1590172643', authorId: 'A004', translatorId: 'T004',
        categoryId: 'C001', branchId: 'B002', price: 14.00, language: 'Kurdish',
        description: 'The classic novel of the Çukurova region.',
        pages: 380, publicationDate: '1955-06-01', shelfLocation: 'C-02', cover: '📓', status: 'active' },
      { id: 'BK006', title: 'I Stared at the Night of the City', isbn: '978-1846592300', authorId: 'A005',
        translatorId: 'T001', categoryId: 'C001', branchId: 'B003', price: 16.00, language: 'English',
        description: 'A magical-realist novel set in Kurdistan.',
        pages: 612, publicationDate: '2008-10-15', shelfLocation: 'D-09', cover: '📔', status: 'active' },
      { id: 'BK007', title: 'The Last Pomegranate Tree', isbn: '978-1953861252', authorId: 'A005',
        translatorId: 'T001', categoryId: 'C001', branchId: 'B003', price: 16.50, language: 'English',
        description: 'A father searches for his son in war-torn Iraq.',
        pages: 376, publicationDate: '2002-09-01', shelfLocation: 'D-10', cover: '📒', status: 'active' },
      { id: 'BK008', title: 'Brave Children: Stories', isbn: '978-9929556677', authorId: 'A001',
        translatorId: null, categoryId: 'C004', branchId: 'B004', price: 7.00, language: 'Kurdish',
        description: 'Beautifully illustrated stories for young readers.',
        pages: 64, publicationDate: '2019-01-15', shelfLocation: 'K-02', cover: '📕', status: 'active' },
      { id: 'BK009', title: 'Cosmos Explained', isbn: '978-1234500011', authorId: 'A003', translatorId: 'T002',
        categoryId: 'C005', branchId: 'B004', price: 22.00, language: 'English',
        description: 'A modern introduction to astrophysics.',
        pages: 410, publicationDate: '2018-11-09', shelfLocation: 'S-12', cover: '📗', status: 'active' },
      { id: 'BK010', title: 'Atomic Habits', isbn: '978-0735211292', authorId: 'A002', translatorId: null,
        categoryId: 'C006', branchId: 'B005', price: 19.99, language: 'English',
        description: 'Tiny changes, remarkable results.',
        pages: 320, publicationDate: '2018-10-16', shelfLocation: 'SD-01', cover: '📘', status: 'active' }
    ],

    members: [
      { id: 'M001', fullName: 'Avin Hussein', email: 'avin@mail.com', phone: '+964-750-501-1001',
        membershipNumber: 'LIB-2024-0001', address: 'Erbil, Kurdistan', registrationDate: '2024-02-12', status: 'active' },
      { id: 'M002', fullName: 'Saman Karim', email: 'saman@mail.com', phone: '+964-750-501-1002',
        membershipNumber: 'LIB-2024-0002', address: 'Erbil, Ankawa', registrationDate: '2024-03-04', status: 'active' },
      { id: 'M003', fullName: 'Berivan Aziz', email: 'berivan@mail.com', phone: '+964-750-501-1003',
        membershipNumber: 'LIB-2024-0003', address: 'Erbil', registrationDate: '2024-04-20', status: 'active' },
      { id: 'M004', fullName: 'Diyari Omer', email: 'diyari@mail.com', phone: '+964-770-501-2001',
        membershipNumber: 'LIB-2024-0004', address: 'Sulaymaniyah', registrationDate: '2024-05-08', status: 'active' },
      { id: 'M005', fullName: 'Helan Rashid', email: 'helan@mail.com', phone: '+964-770-501-2002',
        membershipNumber: 'LIB-2024-0005', address: 'Sulaymaniyah', registrationDate: '2024-06-15', status: 'inactive' },
      { id: 'M006', fullName: 'Zaid Mohammed', email: 'zaid@mail.com', phone: '+964-751-501-3001',
        membershipNumber: 'LIB-2024-0006', address: 'Duhok', registrationDate: '2024-07-04', status: 'active' },
      { id: 'M007', fullName: 'Roj Karim', email: 'roj@mail.com', phone: '+964-750-501-1004',
        membershipNumber: 'LIB-2024-0007', address: 'Erbil, Family Mall', registrationDate: '2024-08-18', status: 'active' },
      { id: 'M008', fullName: 'Lana Star', email: 'lana@mail.com', phone: '+964-751-501-3002',
        membershipNumber: 'LIB-2024-0008', address: 'Zakho', registrationDate: '2024-09-30', status: 'active' }
    ],

    bookings: [
      { id: 'BO001', bookId: 'BK001', memberId: 'M001', branchId: 'B001',
        bookingDate: '2025-09-01', dueDate: '2025-09-15', returnDate: '2025-09-13',
        status: 'returned', notes: 'Returned in good condition.' },
      { id: 'BO002', bookId: 'BK003', memberId: 'M002', branchId: 'B001',
        bookingDate: '2025-09-20', dueDate: '2025-10-04', returnDate: null,
        status: 'borrowed', notes: '' },
      { id: 'BO003', bookId: 'BK002', memberId: 'M003', branchId: 'B001',
        bookingDate: '2025-10-05', dueDate: '2025-10-19', returnDate: null,
        status: 'overdue', notes: 'Member contacted.' },
      { id: 'BO004', bookId: 'BK004', memberId: 'M004', branchId: 'B002',
        bookingDate: '2025-10-08', dueDate: '2025-10-22', returnDate: null,
        status: 'borrowed', notes: '' },
      { id: 'BO005', bookId: 'BK005', memberId: 'M005', branchId: 'B002',
        bookingDate: '2025-09-25', dueDate: '2025-10-09', returnDate: '2025-10-08',
        status: 'returned', notes: '' },
      { id: 'BO006', bookId: 'BK006', memberId: 'M006', branchId: 'B003',
        bookingDate: '2025-10-10', dueDate: '2025-10-24', returnDate: null,
        status: 'reserved', notes: 'Pickup pending.' },
      { id: 'BO007', bookId: 'BK008', memberId: 'M007', branchId: 'B004',
        bookingDate: '2025-10-01', dueDate: '2025-10-15', returnDate: null,
        status: 'borrowed', notes: '' },
      { id: 'BO008', bookId: 'BK010', memberId: 'M008', branchId: 'B005',
        bookingDate: '2025-09-12', dueDate: '2025-09-26', returnDate: null,
        status: 'cancelled', notes: 'Cancelled by member.' }
    ],

    stock: [
      { id: 'ST001', bookId: 'BK001', branchId: 'B001', available: 12, reserved: 0, borrowed: 0, sold: 6, event: 0, damaged: 1, lost: 0 },
      { id: 'ST002', bookId: 'BK002', branchId: 'B001', available: 4,  reserved: 1, borrowed: 1, sold: 3, event: 0, damaged: 0, lost: 0 },
      { id: 'ST003', bookId: 'BK003', branchId: 'B001', available: 18, reserved: 0, borrowed: 1, sold: 8, event: 4, damaged: 0, lost: 0 },
      { id: 'ST004', bookId: 'BK004', branchId: 'B002', available: 9,  reserved: 0, borrowed: 1, sold: 5, event: 0, damaged: 0, lost: 0 },
      { id: 'ST005', bookId: 'BK005', branchId: 'B002', available: 3,  reserved: 0, borrowed: 0, sold: 4, event: 0, damaged: 1, lost: 0 },
      { id: 'ST006', bookId: 'BK006', branchId: 'B003', available: 7,  reserved: 1, borrowed: 0, sold: 2, event: 0, damaged: 0, lost: 0 },
      { id: 'ST007', bookId: 'BK007', branchId: 'B003', available: 11, reserved: 0, borrowed: 0, sold: 1, event: 5, damaged: 0, lost: 0 },
      { id: 'ST008', bookId: 'BK008', branchId: 'B004', available: 20, reserved: 0, borrowed: 1, sold: 9, event: 0, damaged: 0, lost: 0 },
      { id: 'ST009', bookId: 'BK009', branchId: 'B004', available: 2,  reserved: 0, borrowed: 0, sold: 3, event: 0, damaged: 0, lost: 1 },
      { id: 'ST010', bookId: 'BK010', branchId: 'B005', available: 15, reserved: 0, borrowed: 0, sold: 12, event: 0, damaged: 0, lost: 0 }
    ],

    sales: [
      { id: 'SL001', branchId: 'B001', staffId: 'U004', customerName: 'Walk-in Customer',
        items: [{ bookId: 'BK001', quantity: 2, unitPrice: 15.00, totalPrice: 30.00 },
                { bookId: 'BK003', quantity: 1, unitPrice: 9.50,  totalPrice: 9.50 }],
        totalAmount: 39.50, discount: 0, paymentMethod: 'cash', status: 'completed',
        source: 'branch', createdAt: '2025-10-12 10:24' },
      { id: 'SL002', branchId: 'B001', staffId: 'U002', customerName: 'Avin H.',
        items: [{ bookId: 'BK002', quantity: 1, unitPrice: 18.00, totalPrice: 18.00 }],
        totalAmount: 18.00, discount: 2.00, paymentMethod: 'card', status: 'completed',
        source: 'branch', createdAt: '2025-10-14 14:08' },
      { id: 'SL003', branchId: 'B002', staffId: 'U006', customerName: 'Diyari O.',
        items: [{ bookId: 'BK004', quantity: 1, unitPrice: 17.00, totalPrice: 17.00 },
                { bookId: 'BK005', quantity: 2, unitPrice: 14.00, totalPrice: 28.00 }],
        totalAmount: 45.00, discount: 5.00, paymentMethod: 'fastpay', status: 'completed',
        source: 'branch', createdAt: '2025-10-15 11:42' },
      { id: 'SL004', branchId: 'B003', staffId: 'U001', customerName: 'Zaid M.',
        items: [{ bookId: 'BK006', quantity: 1, unitPrice: 16.00, totalPrice: 16.00 }],
        totalAmount: 16.00, discount: 0, paymentMethod: 'cash', status: 'refunded',
        source: 'branch', createdAt: '2025-10-16 09:16' },
      { id: 'SL005', branchId: 'B004', staffId: 'U005', customerName: 'Roj K.',
        items: [{ bookId: 'BK008', quantity: 3, unitPrice: 7.00,  totalPrice: 21.00 },
                { bookId: 'BK009', quantity: 1, unitPrice: 22.00, totalPrice: 22.00 }],
        totalAmount: 43.00, discount: 3.00, paymentMethod: 'card', status: 'completed',
        source: 'branch', createdAt: '2025-10-17 17:30' }
    ],

    events: [
      { id: 'EV001', name: 'Erbil International Book Fair', location: 'Erbil Sports Hall',
        branchId: 'B001', startDate: '2025-11-05', endDate: '2025-11-12',
        assignedStaffIds: ['U004'], status: 'upcoming', createdBy: 'U002', createdAt: '2025-10-01',
        books: [
          { bookId: 'BK001', quantityTaken: 10, quantitySold: 0, quantityReturned: 0, quantityLost: 0 },
          { bookId: 'BK003', quantityTaken: 15, quantitySold: 0, quantityReturned: 0, quantityLost: 0 }
        ]
      },
      { id: 'EV002', name: 'University Library Day', location: 'Salahaddin University',
        branchId: 'B001', startDate: '2025-10-20', endDate: '2025-10-21',
        assignedStaffIds: ['U004', 'U002'], status: 'completed', createdBy: 'U002', createdAt: '2025-10-05',
        books: [
          { bookId: 'BK002', quantityTaken: 8,  quantitySold: 6, quantityReturned: 2, quantityLost: 0 },
          { bookId: 'BK003', quantityTaken: 12, quantitySold: 9, quantityReturned: 3, quantityLost: 0 }
        ]
      },
      { id: 'EV003', name: 'Sulaymaniyah Cultural Week', location: 'Sulaymaniyah Cultural Center',
        branchId: 'B002', startDate: '2025-11-15', endDate: '2025-11-22',
        assignedStaffIds: ['U006'], status: 'upcoming', createdBy: 'U007', createdAt: '2025-10-10',
        books: [
          { bookId: 'BK004', quantityTaken: 6, quantitySold: 0, quantityReturned: 0, quantityLost: 0 },
          { bookId: 'BK005', quantityTaken: 5, quantitySold: 0, quantityReturned: 0, quantityLost: 0 }
        ]
      }
    ],

    stockMovements: [
      { id: 'SM001', bookId: 'BK001', fromBranchId: null, toBranchId: 'B001', eventId: null,
        movementType: 'stock_in', quantity: 20, note: 'Initial stock', createdBy: 'U001', createdAt: '2025-08-01 09:00' },
      { id: 'SM002', bookId: 'BK002', fromBranchId: null, toBranchId: 'B001', eventId: null,
        movementType: 'stock_in', quantity: 10, note: 'Initial stock', createdBy: 'U001', createdAt: '2025-08-01 09:05' },
      { id: 'SM003', bookId: 'BK001', fromBranchId: 'B001', toBranchId: null, eventId: null,
        movementType: 'sale', quantity: 2, note: 'POS sale', createdBy: 'U004', createdAt: '2025-10-12 10:24' },
      { id: 'SM004', bookId: 'BK003', fromBranchId: 'B001', toBranchId: null, eventId: 'EV001',
        movementType: 'event_transfer', quantity: 4, note: 'Erbil Book Fair', createdBy: 'U002', createdAt: '2025-10-15 09:00' },
      { id: 'SM005', bookId: 'BK002', fromBranchId: null, toBranchId: 'B001', eventId: 'EV002',
        movementType: 'event_return', quantity: 2, note: 'Returned from University Day', createdBy: 'U002', createdAt: '2025-10-22 18:00' }
    ],

    activityLogs: [
      { id: 'AL001', action: 'login', description: 'Super Admin logged in', userId: 'U001',
        role: 'super_admin', branchId: null, createdAt: '2025-10-18 08:00' },
      { id: 'AL002', action: 'branch_created', description: 'Created Family Mall Sub Branch', userId: 'U002',
        role: 'branch_admin', branchId: 'B001', createdAt: '2025-05-10 10:12' },
      { id: 'AL003', action: 'staff_added', description: 'Added staff Noor Salim', userId: 'U002',
        role: 'branch_admin', branchId: 'B001', createdAt: '2025-05-04 11:00' },
      { id: 'AL004', action: 'book_created', description: 'Added book "The Kite Runner"', userId: 'U002',
        role: 'branch_admin', branchId: 'B001', createdAt: '2025-09-01 12:14' },
      { id: 'AL005', action: 'book_sold', description: 'Sold 2x The Kite Runner + 1x Free Bird Poems', userId: 'U004',
        role: 'staff', branchId: 'B001', createdAt: '2025-10-12 10:24' },
      { id: 'AL006', action: 'stock_transferred', description: '4 copies of Free Bird Poems sent to Erbil Book Fair',
        userId: 'U002', role: 'branch_admin', branchId: 'B001', createdAt: '2025-10-15 09:00' },
      { id: 'AL007', action: 'permission_updated', description: 'Updated permissions for Noor Salim', userId: 'U002',
        role: 'branch_admin', branchId: 'B001', createdAt: '2025-09-15 16:20' },
      { id: 'AL008', action: 'booking_created', description: 'Booking BO002 created for Saman Karim', userId: 'U004',
        role: 'staff', branchId: 'B001', createdAt: '2025-09-20 13:14' },
      { id: 'AL009', action: 'event_created', description: 'Created Erbil International Book Fair', userId: 'U002',
        role: 'branch_admin', branchId: 'B001', createdAt: '2025-10-01 11:00' },
      { id: 'AL010', action: 'event_books_returned', description: 'Returned 5 books from University Library Day',
        userId: 'U002', role: 'branch_admin', branchId: 'B001', createdAt: '2025-10-22 18:00' },
      { id: 'AL011', action: 'sale_refunded', description: 'Refunded sale SL004', userId: 'U001',
        role: 'super_admin', branchId: 'B003', createdAt: '2025-10-16 17:00' },
      { id: 'AL012', action: 'settings_updated', description: 'Updated system settings', userId: 'U001',
        role: 'super_admin', branchId: null, createdAt: '2025-10-17 10:00' },
      { id: 'AL013', action: 'login', description: 'Branch Admin Lara Hassan logged in', userId: 'U002',
        role: 'branch_admin', branchId: 'B001', createdAt: '2025-10-18 09:12' },
      { id: 'AL014', action: 'login', description: 'Sub-Branch Admin Ranj Hussein logged in', userId: 'U003',
        role: 'sub_branch_admin', branchId: 'B004', createdAt: '2025-10-18 10:30' },
      { id: 'AL015', action: 'login', description: 'Staff Noor Salim logged in', userId: 'U004',
        role: 'staff', branchId: 'B001', createdAt: '2025-10-18 11:45' }
    ]
  };
}

function defaultSettings() {
  return {
    libraryName: 'BookHive',
    logo: '📚',
    mainBranchName: 'Erbil Main Branch',
    contactEmail: 'support@bookhive.io',
    contactPhone: '+964-750-100-0001',
    theme: 'light',
    primaryColor: '#6366f1',
    defaultDueDays: 14,
    maxBookingLimit: 3,
    lateWarningDays: 3,
    notifications: { email: true, system: true, lowStock: true, overdue: true },
    language: 'en'
  };
}

/* ---------- IN-MEMORY DB ---------- */
const DB = (function loadDB(){
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Backfill keys in case schema changed
      const base = defaultData();
      return Object.assign(base, parsed);
    }
  } catch (e) { console.warn('Failed to load DB:', e); }
  return defaultData();
})();

const SETTINGS = (function loadSettings(){
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return Object.assign(defaultSettings(), JSON.parse(raw));
  } catch (e) { console.warn('Failed to load settings:', e); }
  return defaultSettings();
})();

function saveDB() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(DB)); } catch (e) {}
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(SETTINGS)); } catch (e) {}
}
function resetDB() {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(SETTINGS_KEY);
  location.reload();
}

/* ---------- ID helpers ---------- */
function nextId(prefix, list) {
  let max = 0;
  list.forEach(item => {
    const n = parseInt(String(item.id).replace(/\D/g, ''), 10);
    if (!isNaN(n) && n > max) max = n;
  });
  const n = String(max + 1).padStart(3, '0');
  return prefix + n;
}

/* ---------- Lookups ---------- */
function findById(list, id) { return list.find(x => x.id === id); }
function getBookById(id)    { return findById(DB.books, id); }
function getBranchById(id)  { return findById(DB.branches, id); }
function getUserById(id)    { return findById(DB.users, id); }
function getAuthorById(id)  { return findById(DB.authors, id); }
function getTranslatorById(id) { return findById(DB.translators, id); }
function getCategoryById(id){ return findById(DB.categories, id); }
function getMemberById(id)  { return findById(DB.members, id); }
function getStockById(id)   { return findById(DB.stock, id); }
function getStockFor(bookId, branchId) {
  return DB.stock.find(s => s.bookId === bookId && s.branchId === branchId);
}
function getBookCount(branchId) {
  return DB.books.filter(b => b.branchId === branchId).length;
}
function getStaffCount(branchId) {
  return DB.users.filter(u => u.branchId === branchId).length;
}
function getSubBranches(parentId) {
  return DB.branches.filter(b => b.parentBranchId === parentId);
}

/* ---------- Formatting helpers ---------- */
function fmtMoney(n) { return '$' + (Number(n) || 0).toFixed(2); }
function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toISOString().slice(0, 10);
}
function fmtDateTime(d) {
  if (!d) return '—';
  if (typeof d === 'string' && d.length <= 16) return d;
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toISOString().slice(0, 16).replace('T', ' ');
}
function now() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function today() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}
function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + Number(days));
  return d.toISOString().slice(0, 10);
}
function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* Expose */
window.DB = DB;
window.SETTINGS = SETTINGS;
window.ROLES = ROLES;
window.ROLE_LABELS = ROLE_LABELS;
window.PERMISSION_GROUPS = PERMISSION_GROUPS;
window.ALL_PERMISSIONS = ALL_PERMISSIONS;
window.saveDB = saveDB;
window.saveSettings = saveSettings;
window.resetDB = resetDB;
window.nextId = nextId;
window.findById = findById;
window.getBookById = getBookById;
window.getBranchById = getBranchById;
window.getUserById = getUserById;
window.getAuthorById = getAuthorById;
window.getTranslatorById = getTranslatorById;
window.getCategoryById = getCategoryById;
window.getMemberById = getMemberById;
window.getStockById = getStockById;
window.getStockFor = getStockFor;
window.getBookCount = getBookCount;
window.getStaffCount = getStaffCount;
window.getSubBranches = getSubBranches;
window.fmtMoney = fmtMoney;
window.fmtDate = fmtDate;
window.fmtDateTime = fmtDateTime;
window.now = now;
window.today = today;
window.addDays = addDays;
window.escapeHtml = escapeHtml;
