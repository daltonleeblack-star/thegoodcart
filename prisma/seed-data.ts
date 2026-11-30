// Reference data for The Good Cart. Categories and seasonal events are real launch content.
// Retailers and deals are DEMO DATA: retailer names are real stores (used only to make the demo
// realistic), but every demo code is a placeholder prefixed "DEMO" and every demo deal is labeled.

export const CATEGORIES = [
  { slug: "fashion-clothing", name: "Fashion & Clothing", shortName: "Fashion", icon: "shirt", color: "#7A5C61", interest: "Fashion",
    intro: "Wardrobe staples, seasonal edits and the pieces you'll reach for again and again, for less.",
    description: "The best fashion savings usually come at the turn of each season, when retailers clear inventory to make room for new collections. Sign up for store emails before a big purchase (many offer 10 to 20 percent off a first order), check the sale section before using a code, and look for free-returns policies so a discount never becomes a gamble.",
    keywords: "clothing,apparel,dress,dresses,jeans,denim,sweater,jacket,coat,activewear,lingerie,tops,shirts,outfit,fashion,women's,men's",
    seasonal: "Winter coats and knitwear hit their deepest markdowns from late December through January.",
    children: [["womens-clothing", "Women's Clothing", "women's,womens,dress,blouse"], ["mens-clothing", "Men's Clothing", "men's,mens,suits,chinos"]] },
  { slug: "shoes-accessories", name: "Shoes & Accessories", shortName: "Shoes", icon: "shoe", color: "#8A6A36", interest: "Fashion",
    intro: "Sneakers, boots, bags, jewelry and the finishing touches, with codes that make them easier to justify.",
    description: "Footwear brands often run sitewide events around holidays and back-to-school, while accessories see their best prices during gifting season. Free shipping thresholds matter here: bundling a pair of shoes with socks or care products can save more than a small percentage code.",
    keywords: "shoes,sneakers,boots,sandals,heels,handbag,bag,bags,wallet,jewelry,watch,watches,sunglasses,accessories,belt", seasonal: null, children: [] },
  { slug: "beauty-skincare", name: "Beauty & Skincare", shortName: "Beauty", icon: "beauty", color: "#A0626B", interest: "Beauty",
    intro: "Skincare, makeup, haircare and fragrance, plus the gift-with-purchase offers beauty shoppers love.",
    description: "Beauty retailers reward loyalty: points programs, birthday gifts and free samples add up. The biggest events tend to fall in spring and around the holidays, and gift-with-purchase offers can be worth more than a percentage off if you'd use the extras.",
    keywords: "beauty,skincare,skin care,makeup,cosmetics,serum,moisturizer,fragrance,perfume,haircare,hair,nail,spf,sunscreen",
    seasonal: "Holiday gift sets offer some of the year's best value per product.", children: [] },
  { slug: "home-garden", name: "Home & Garden", shortName: "Home", icon: "home", color: "#4F6B57", interest: "Home",
    intro: "Kitchen upgrades, bedding, organization and outdoor projects, at prices that feel good.",
    description: "Home goods follow predictable sale cycles: bedding and linens in January's white sales, outdoor and garden in late summer clearance, and kitchen appliances around Black Friday. Compare the per-item price when bundles are offered.",
    keywords: "home,kitchen,cookware,bedding,sheets,towels,bath,decor,garden,outdoor,patio,storage,organization,cleaning,appliance,vacuum,grill",
    seasonal: "Patio and garden gear is cheapest in late August and September.",
    children: [["kitchen", "Kitchen & Dining", "kitchen,cookware,knives,dinnerware,coffee"], ["outdoor-garden", "Outdoor & Garden", "garden,patio,outdoor,grill,plants"]] },
  { slug: "furniture-decor", name: "Furniture & Home Décor", shortName: "Furniture", icon: "sofa", color: "#6B5A45", interest: "Home",
    intro: "Sofas, rugs, lighting and the details that make a space feel finished.",
    description: "Large furniture purchases are where codes pay off most. Watch for holiday-weekend events (Presidents' Day, Memorial Day, Labor Day), ask about delivery fees before checkout, and read return policies for big items carefully.",
    keywords: "furniture,sofa,couch,chair,table,desk,bed,mattress,rug,rugs,lighting,lamp,decor,décor,mirror,wall art,dresser", seasonal: null, children: [] },
  { slug: "electronics-tech", name: "Electronics & Technology", shortName: "Electronics", icon: "device", color: "#3E5A6E", interest: "Electronics",
    intro: "Laptops, headphones, TVs, smart home and the gadgets worth upgrading to.",
    description: "Electronics prices swing the most around Black Friday, Cyber Monday, back-to-school and new-model launches. Open-box and certified refurbished items can be excellent value, and price-match policies are worth knowing.",
    keywords: "electronics,tech,laptop,computer,tablet,phone,headphones,earbuds,tv,television,camera,smart home,speaker,gaming,console,monitor,charger",
    seasonal: "Cyber Monday is typically the strongest day of the year for tech deals.",
    children: [["laptops-computers", "Laptops & Computers", "laptop,computer,pc,macbook,monitor"], ["audio", "Headphones & Audio", "headphones,earbuds,speaker,audio,soundbar"]] },
  { slug: "grocery-food", name: "Grocery & Food", shortName: "Grocery", icon: "grocery", color: "#6E7A3E", interest: "Grocery",
    intro: "Groceries, meal kits, specialty foods and delivery, so everyday essentials cost a little less.",
    description: "First-order credits on delivery services and meal kits are generous, and subscribe-and-save programs can trim regular staples. Stack store loyalty offers with digital coupons where retailers allow it.",
    keywords: "grocery,groceries,food,snacks,meal kit,meal kits,coffee,tea,wine,delivery,pantry,organic,produce", seasonal: null, children: [] },
  { slug: "travel-hotels", name: "Travel & Hotels", shortName: "Travel", icon: "plane", color: "#3F6670", interest: "Travel",
    intro: "Hotels, flights, rentals and luggage, plus the booking codes that stretch a trip further.",
    description: "Travel deals are time-sensitive and often tied to booking or travel windows, so read the dates carefully. Members-only rates, bundling hotel and flight, and flexible dates usually beat any single code.",
    keywords: "travel,hotel,hotels,flight,flights,airfare,vacation,resort,cruise,car rental,luggage,suitcase,booking,trip",
    seasonal: "Travel sales cluster around the new year and the Tuesday after Thanksgiving.",
    children: [["hotels", "Hotels & Stays", "hotel,resort,stay,rental"], ["luggage", "Luggage & Travel Gear", "luggage,suitcase,carry-on,backpack"]] },
  { slug: "restaurants-dining", name: "Restaurants & Dining", shortName: "Dining", icon: "dining", color: "#8B4F3A", interest: "General Deals",
    intro: "Takeout, delivery and dining-out deals, from weeknight dinners to celebrations.",
    description: "Restaurant chains reward app users and loyalty members with the best offers, and delivery platforms frequently run first-order and weekday promotions. Gift card bonuses around the holidays are another easy win.",
    keywords: "restaurant,restaurants,dining,takeout,delivery,pizza,burger,food delivery,gift card,dinner", seasonal: null, children: [] },
  { slug: "kids-baby", name: "Kids & Baby", shortName: "Kids", icon: "baby", color: "#7C6A9A", interest: "Family",
    intro: "Baby gear, kids' clothing, toys and school supplies, chosen with growing families in mind.",
    description: "Kids grow fast, so seasonal clearance and multi-buy offers are especially useful. Big-ticket baby gear (strollers, car seats) sees its best prices at major retail events; always confirm safety standards and recall status.",
    keywords: "kids,baby,toddler,toys,toy,stroller,car seat,diapers,nursery,children,school,backpack", seasonal: null, children: [] },
  { slug: "pets", name: "Pets", shortName: "Pets", icon: "paw", color: "#7A6440", interest: "Pets",
    intro: "Food, treats, toys and care for the animals who run the household.",
    description: "Autoship programs typically take 5 to 35 percent off recurring pet food orders, and first-order offers are common. Compare price per pound when switching brands or sizes.",
    keywords: "pet,pets,dog,dogs,cat,cats,pet food,treats,litter,toys,vet,pet supplies", seasonal: null, children: [] },
  { slug: "health-wellness", name: "Health & Wellness", shortName: "Wellness", icon: "wellness", color: "#4E7A6A", interest: "General Deals",
    intro: "Vitamins, fitness, sleep and self-care, for feeling your best without overspending.",
    description: "Subscriptions, bundles and new-year fitness promotions are where wellness savings concentrate. Consult a professional before starting supplements; a deal shouldn't decide what's right for your health.",
    keywords: "health,wellness,vitamins,supplements,fitness,sleep,pharmacy,protein,yoga,meditation,personal care", seasonal: "January is the strongest month for fitness and wellness promotions.", children: [] },
  { slug: "sports-outdoors", name: "Sports & Outdoors", shortName: "Outdoors", icon: "sport", color: "#566B3E", interest: "Sports",
    intro: "Gear for the trail, the gym, the court and everywhere in between.",
    description: "Outdoor retailers hold member events and end-of-season sales: buy winter gear in spring and camping gear in fall for the deepest discounts.",
    keywords: "sports,outdoor,outdoors,camping,hiking,running,cycling,bike,golf,fitness,gym,ski,snowboard,fishing,athletic", seasonal: null, children: [] },
  { slug: "automotive", name: "Automotive", shortName: "Auto", icon: "car", color: "#555E66", interest: "General Deals",
    intro: "Parts, tires, accessories and service, so keeping the car running costs less.",
    description: "Tire rebates peak in spring and fall, and parts retailers frequently offer percentage-off codes for online orders with in-store pickup.",
    keywords: "auto,automotive,car,cars,tires,tire,parts,oil change,car care,accessories,truck", seasonal: null, children: [] },
  { slug: "entertainment", name: "Entertainment", shortName: "Entertainment", icon: "ticket", color: "#6A4E72", interest: "Entertainment",
    intro: "Streaming, tickets, books, games and the things that make downtime better.",
    description: "Streaming services offer their best introductory prices around Black Friday, and annual plans usually beat monthly. Watch for bundles that replace subscriptions you already pay for.",
    keywords: "entertainment,streaming,movies,music,tickets,concert,books,games,video games,subscription,events", seasonal: null, children: [] },
  { slug: "gifts-holidays", name: "Gifts & Holidays", shortName: "Gifts", icon: "gift", color: "#9A3B2E", interest: "General Deals",
    intro: "Thoughtful gifts for every name on the list, and the holiday offers that make giving easier.",
    description: "Shop early for the best selection, use gift guides to narrow choices, and check shipping cutoffs before relying on a deal in December.",
    keywords: "gift,gifts,holiday,holidays,christmas,hanukkah,valentine,mother's day,father's day,birthday,stocking stuffers,flowers",
    seasonal: "Most retailers publish their final holiday shipping dates in early December.", children: [] },
  { slug: "office-school", name: "Office & School Supplies", shortName: "Office", icon: "pencil", color: "#5C6E4E", interest: "Family",
    intro: "Desks, chairs, stationery and back-to-school essentials.",
    description: "Back-to-school sales in July and August bring the year's lowest prices on supplies, while office furniture tends to drop around new-year planning and holiday weekends.",
    keywords: "office,school,supplies,stationery,notebook,pens,printer,ink,desk chair,backpack,calendar,planner", seasonal: null, children: [] },
  { slug: "everyday-essentials", name: "Everyday Essentials", shortName: "Essentials", icon: "basket", color: "#6E7A72", interest: "General Deals",
    intro: "Household basics, personal care and the things you buy every week, for a little less every time.",
    description: "On essentials, consistency beats big one-off discounts: subscribe-and-save, store brands, bulk sizes and loyalty rewards quietly lower what you spend all year.",
    keywords: "essentials,household,paper towels,toilet paper,detergent,laundry,cleaning,soap,toothpaste,razors,batteries,bulk", seasonal: null, children: [] },
] as const;

export const SEASONAL = [
  { slug: "black-friday", name: "Black Friday", start: "2026-11-20", end: "2026-11-29", intro: "The biggest shopping weekend of the year. We gather the offers worth your attention and keep removing the ones that end." },
  { slug: "cyber-monday", name: "Cyber Monday", start: "2026-11-28", end: "2026-12-02", intro: "Online-only savings, especially strong for electronics, fashion and home. Many offers run through Tuesday." },
  { slug: "holiday-gifting", name: "Holiday Gifting", start: "2026-12-01", end: "2026-12-24", intro: "Gifts for everyone on your list, with an eye on shipping cutoffs so deals arrive in time." },
  { slug: "winter-clearance", name: "Winter Clearance", start: "2026-12-26", end: "2027-01-31", intro: "End-of-season markdowns on coats, boots, bedding and holiday décor." },
  { slug: "valentines-day", name: "Valentine's Day", start: "2027-01-25", end: "2027-02-14", intro: "Flowers, dinners, gifts and little luxuries for the people you love." },
  { slug: "back-to-school", name: "Back to School", start: "2027-07-10", end: "2027-09-05", intro: "Supplies, tech, backpacks and clothes for the new school year." },
];

// [name, slug, primary category, other categories, website, description, featured]
export const RETAILERS: [string, string, string, string[], string, string, boolean][] = [
  ["Target", "target", "everyday-essentials", ["home-garden", "kids-baby", "fashion-clothing"], "https://www.target.com", "A one-stop shop for home, style, essentials and more, with in-store pickup and same-day delivery options.", true],
  ["Nordstrom", "nordstrom", "fashion-clothing", ["shoes-accessories", "beauty-skincare"], "https://www.nordstrom.com", "A fashion retailer known for designer and contemporary brands, a wide shoe selection, and generous service.", true],
  ["Wayfair", "wayfair", "furniture-decor", ["home-garden", "office-school"], "https://www.wayfair.com", "An online destination for furniture, décor and home goods across a huge range of styles and budgets.", true],
  ["Best Buy", "best-buy", "electronics-tech", ["entertainment"], "https://www.bestbuy.com", "Consumer electronics, appliances and tech services, with open-box and price-match options.", true],
  ["Sephora", "sephora", "beauty-skincare", [], "https://www.sephora.com", "Prestige beauty, skincare, fragrance and haircare from a wide range of brands.", true],
  ["Ulta Beauty", "ulta-beauty", "beauty-skincare", [], "https://www.ulta.com", "Beauty at every price point, from drugstore favorites to prestige brands, plus salon services.", false],
  ["Macy's", "macys", "fashion-clothing", ["home-garden", "shoes-accessories", "gifts-holidays"], "https://www.macys.com", "A department store offering fashion, home, beauty and gifts.", false],
  ["Old Navy", "old-navy", "fashion-clothing", ["kids-baby"], "https://oldnavy.gap.com", "Affordable everyday clothing for the whole family.", false],
  ["Nike", "nike", "shoes-accessories", ["sports-outdoors", "fashion-clothing"], "https://www.nike.com", "Athletic footwear, apparel and gear for sport and everyday wear.", true],
  ["Zappos", "zappos", "shoes-accessories", ["fashion-clothing"], "https://www.zappos.com", "Shoes, clothing and accessories, known for its customer service and return policy.", false],
  ["REI", "rei", "sports-outdoors", [], "https://www.rei.com", "A co-op for outdoor gear and apparel: camping, hiking, cycling, climbing and more.", false],
  ["Dick's Sporting Goods", "dicks-sporting-goods", "sports-outdoors", ["shoes-accessories"], "https://www.dickssportinggoods.com", "Sporting goods, athletic apparel and equipment for every season.", false],
  ["Chewy", "chewy", "pets", [], "https://www.chewy.com", "Pet food, supplies and pharmacy with Autoship for recurring orders.", true],
  ["Petco", "petco", "pets", [], "https://www.petco.com", "Pet supplies, grooming, vet services and food for every kind of pet.", false],
  ["Home Depot", "home-depot", "home-garden", ["furniture-decor"], "https://www.homedepot.com", "Home improvement, tools, appliances, garden and building supplies.", false],
  ["Lowe's", "lowes", "home-garden", [], "https://www.lowes.com", "Home improvement, appliances, outdoor and garden supplies.", false],
  ["Pottery Barn", "pottery-barn", "furniture-decor", ["home-garden"], "https://www.potterybarn.com", "Home furnishings and décor with a classic, comfortable style.", false],
  ["Crate & Barrel", "crate-and-barrel", "furniture-decor", ["home-garden"], "https://www.crateandbarrel.com", "Modern furniture, kitchenware and home accessories.", false],
  ["Expedia", "expedia", "travel-hotels", [], "https://www.expedia.com", "Book hotels, flights, car rentals and vacation packages.", true],
  ["Hotels.com", "hotels-com", "travel-hotels", [], "https://www.hotels.com", "Hotel booking with a rewards program for frequent stays.", false],
  ["Samsonite", "samsonite", "travel-hotels", ["shoes-accessories"], "https://shop.samsonite.com", "Luggage, backpacks and travel accessories.", false],
  ["Instacart", "instacart", "grocery-food", ["everyday-essentials"], "https://www.instacart.com", "Grocery delivery and pickup from local stores.", false],
  ["HelloFresh", "hellofresh", "grocery-food", [], "https://www.hellofresh.com", "Meal kits delivered weekly with step-by-step recipes.", false],
  ["DoorDash", "doordash", "restaurants-dining", ["grocery-food"], "https://www.doordash.com", "Restaurant and convenience delivery from local businesses.", false],
  ["Carter's", "carters", "kids-baby", ["fashion-clothing"], "https://www.carters.com", "Baby and kids' clothing, pajamas and essentials.", false],
  ["Staples", "staples", "office-school", ["electronics-tech"], "https://www.staples.com", "Office supplies, furniture, technology and print services.", false],
  ["AutoZone", "autozone", "automotive", [], "https://www.autozone.com", "Auto parts, accessories and maintenance supplies.", false],
  ["Fandango", "fandango", "entertainment", [], "https://www.fandango.com", "Movie tickets, showtimes and at-home rentals.", false],
  ["1-800-Flowers", "1-800-flowers", "gifts-holidays", [], "https://www.1800flowers.com", "Flowers, plants and gift baskets for every occasion.", false],
  ["Vitacost", "vitacost", "health-wellness", ["grocery-food", "everyday-essentials"], "https://www.vitacost.com", "Vitamins, supplements, natural foods and wellness products.", false],
];

// Demo deals: [retailerSlug, title, type, percent, amount, codeSuffix|null, endsInDays|null, flags]
// Codes are placeholders ("DEMO-…"), never real retailer codes.
type F = Partial<{ excl: boolean; feat: boolean; pick: boolean; free: boolean; clear: boolean; season: string; under25: number; text: string; terms: string; createdDaysAgo: number; sponsored: boolean; product: string }>;
export const DEMO_DEALS: [string, string, string, number | null, number | null, string | null, number | null, F][] = [
  ["target", "20% off home décor and kitchen essentials", "CODE", 20, null, "HOME20", 3, { season: "cyber-monday", feat: true }],
  ["target", "Free same-day delivery on orders over $35", "FREE_SHIPPING", null, null, null, 30, { free: true }],
  ["target", "Up to 40% off toys for the holidays", "SALE", 40, null, null, 12, { text: "Up to 40% off", season: "holiday-gifting", createdDaysAgo: 1 }],
  ["target", "Kitchen towel 4-pack for $12", "PRODUCT", null, null, null, 9, { under25: 12, product: "Kitchen towel set, 4-pack" }],
  ["nordstrom", "Extra 25% off clearance shoes and boots", "CLEARANCE", 25, null, null, 6, { clear: true, text: "Extra 25% off clearance" }],
  ["nordstrom", "$20 off your first order of $100 or more", "CODE", null, 20, "WELCOME20", 45, { terms: "New customers only. Minimum purchase $100 before tax and shipping." }],
  ["nordstrom", "Free shipping and free returns, every order", "FREE_SHIPPING", null, null, null, null, { free: true }],
  ["wayfair", "Up to 60% off sofas and sectionals", "SALE", 60, null, null, 2, { text: "Up to 60% off", season: "cyber-monday", pick: true }],
  ["wayfair", "15% off your first order", "CODE", 15, null, "FIRST15", 60, { excl: true, terms: "New customers. Excludes select brands and open-box items." }],
  ["wayfair", "Area rugs from $49", "SALE", null, null, null, 14, { text: "Rugs from $49" }],
  ["best-buy", "Save up to $300 on select laptops", "SALE", null, 300, null, 2, { text: "Up to $300 off", season: "cyber-monday", feat: true }],
  ["best-buy", "$50 off noise-canceling headphones", "SALE", null, 50, null, 5, { createdDaysAgo: 0 }],
  ["best-buy", "Open-box TVs up to 30% off", "CLEARANCE", 30, null, null, 20, { text: "Up to 30% off open-box", clear: true }],
  ["best-buy", "USB-C charging cable 2-pack for $14.99", "PRODUCT", null, null, null, 10, { under25: 14.99, product: "USB-C cable 2-pack" }],
  ["sephora", "Free deluxe sample set with any $50 purchase", "GIFT", null, null, "GLOWGIFT", 8, { excl: true, season: "holiday-gifting" }],
  ["sephora", "Up to 50% off holiday value sets", "SALE", 50, null, null, 18, { text: "Up to 50% off sets", season: "holiday-gifting", pick: true }],
  ["sephora", "Mini skincare trio for $22", "PRODUCT", null, null, null, 15, { under25: 22, product: "Mini skincare trio" }],
  ["ulta-beauty", "$10 off $40 on skincare", "CODE", null, 10, "SKIN10", 4, {}],
  ["ulta-beauty", "Buy one, get one 50% off haircare", "BOGO", null, null, null, 9, { text: "BOGO 50% off" }],
  ["macys", "Extra 30% off with code", "CODE", 30, null, "EXTRA30", 1, { season: "cyber-monday", terms: "Exclusions apply. Not valid on everyday values or select brands." }],
  ["macys", "Free shipping on orders of $49+", "FREE_SHIPPING", null, null, null, null, { free: true }],
  ["old-navy", "50% off everything, online only", "SALE", 50, null, null, 1, { text: "50% off everything", season: "cyber-monday", createdDaysAgo: 1 }],
  ["old-navy", "Kids' graphic tees from $6", "PRODUCT", null, null, null, 7, { under25: 6, product: "Kids' graphic tee" }],
  ["nike", "Extra 25% off sale styles", "CODE", 25, null, "SALE25", 3, { feat: true }],
  ["nike", "Free shipping for members", "FREE_SHIPPING", null, null, null, null, { free: true }],
  ["zappos", "20% off select running shoes", "SALE", 20, null, null, 11, {}],
  ["rei", "Up to 30% off camping and hiking gear", "SALE", 30, null, null, 16, { text: "Up to 30% off" }],
  ["rei", "Members get 20% off one full-price item", "CODE", 20, null, "MEMBER20", 2, { excl: true }],
  ["dicks-sporting-goods", "$20 off $100 on fitness equipment", "CODE", null, 20, "FIT20", 13, {}],
  ["chewy", "35% off your first Autoship order", "AUTOMATIC", 35, null, null, 90, { pick: true, terms: "Applied automatically to first Autoship order. Max discount $20." }],
  ["chewy", "Buy 2, get 1 free on select dog toys", "BOGO", null, null, null, 10, { text: "Buy 2, get 1 free" }],
  ["chewy", "Cat treats 3-pack for $9.99", "PRODUCT", null, null, null, 8, { under25: 9.99, product: "Cat treat 3-pack" }],
  ["petco", "20% off your first repeat delivery", "AUTOMATIC", 20, null, null, 40, {}],
  ["home-depot", "Up to 40% off select appliances", "SALE", 40, null, null, 5, { text: "Up to 40% off" }],
  ["home-depot", "Holiday lights and décor from $10", "SALE", null, null, null, 21, { text: "Décor from $10", season: "holiday-gifting" }],
  ["lowes", "$25 off $250 on tools", "CODE", null, 25, "TOOLS25", 6, {}],
  ["pottery-barn", "Up to 30% off bedding and bath", "SALE", 30, null, null, 10, { text: "Up to 30% off", pick: true }],
  ["crate-and-barrel", "15% off dining furniture", "CODE", 15, null, "DINE15", 9, {}],
  ["expedia", "Save 10% on select hotels for members", "CODE", 10, null, "STAY10", 25, { excl: true }],
  ["expedia", "Bundle flight and hotel, save up to $400", "SALE", null, 400, null, 30, { text: "Save up to $400" }],
  ["hotels-com", "Up to 25% off winter getaways", "SALE", 25, null, null, 17, { text: "Up to 25% off" }],
  ["samsonite", "30% off carry-on luggage", "SALE", 30, null, null, 4, { season: "cyber-monday" }],
  ["instacart", "$15 off your first three orders", "CODE", null, 15, "FRESH15", 30, { terms: "New customers. Minimum order $35 each." }],
  ["hellofresh", "Up to 60% off your first box plus free shipping", "CODE", 60, null, "GOODBOX", 20, { free: true, text: "Up to 60% off first box" }],
  ["doordash", "$0 delivery fee on your first month", "AUTOMATIC", null, null, null, 30, { text: "Free delivery for a month" }],
  ["carters", "Doorbusters from $5", "SALE", null, null, null, 2, { text: "Doorbusters from $5", season: "cyber-monday", under25: 5 }],
  ["carters", "Extra 20% off $40+", "CODE", 20, null, "BABY20", 7, {}],
  ["staples", "Up to 50% off office chairs", "SALE", 50, null, null, 12, { text: "Up to 50% off" }],
  ["staples", "Planner and notebook bundle for $18", "PRODUCT", null, null, null, 20, { under25: 18, product: "Planner + notebook bundle" }],
  ["autozone", "20% off online orders with in-store pickup", "CODE", 20, null, "PICKUP20", 14, {}],
  ["fandango", "$5 off two movie tickets", "CODE", null, 5, "MOVIES5", 10, { under25: 5 }],
  ["1-800-flowers", "Up to 30% off holiday arrangements", "SALE", 30, null, null, 22, { text: "Up to 30% off", season: "holiday-gifting" }],
  ["1-800-flowers", "Free shipping on orders over $49", "FREE_SHIPPING", null, null, null, 25, { free: true }],
  ["vitacost", "20% off vitamins and supplements", "CODE", 20, null, "WELL20", 8, {}],
  ["vitacost", "Free shipping on orders of $49+", "FREE_SHIPPING", null, null, null, null, { free: true }],
  ["target", "Sponsored: Holiday gift guide picks", "SALE", null, null, null, 20, { sponsored: true, text: "Gift ideas under $50", season: "holiday-gifting" }],
];

export const ARTICLES = [
  {
    slug: "how-to-save-money-shopping-online", type: "TIPS", category: null, title: "How to save money shopping online (without spending your whole day on it)",
    excerpt: "Ten habits that quietly lower what you spend online, from timing purchases to reading the fine print on a code.",
    body: `Saving money online isn't about chasing every coupon. It's about a few good habits that work in the background.

## 1. Decide what you need before you look for a deal

A discount on something you didn't plan to buy isn't savings. Keep a running list, and use deals to buy what's already on it.

## 2. Check the sale section before you use a code

Many codes exclude sale items. Sometimes the sale price alone beats a percentage-off code on full price, so compare both.

## 3. Learn the store's sale calendar

Most retailers repeat their big events every year: January for linens and fitness, spring for beauty, late summer for outdoor gear, and November for nearly everything. Planning around those windows often beats any single code.

## 4. Read the terms

Look for minimum purchase amounts, excluded brands, new-customer-only conditions and end dates. A code that fails at checkout usually fails for one of those reasons.

## 5. Use free-shipping thresholds wisely

If you're a few dollars short, add something you were going to buy anyway, not something new.

## 6. Join loyalty programs you'll actually use

Points, birthday rewards and member-only pricing add up for stores you shop regularly. Skip the ones you won't.

## 7. Subscribe and save on staples

Recurring delivery programs for pet food, household goods and supplements typically take 5 to 35 percent off. Set reminders to adjust or pause them.

## 8. Know the return policy before you buy

A great price on something you can't return is a gamble. Free returns make discounts safer.

## 9. Track price history on big purchases

For electronics and furniture, prices move a lot. If you can wait, wait for a major event.

## 10. Let the deals come to you

Sign up for [The Weekly Cart](/newsletter) and we'll send the offers worth knowing about, once a week.`,
  },
  {
    slug: "holiday-shopping-guide-2026", type: "SEASONAL", category: "gifts-holidays", seasonal: "holiday-gifting", title: "The 2026 holiday shopping guide: buy smart, ship on time",
    excerpt: "When to shop, what to buy when, and how to make sure gifts arrive before the big day.",
    body: `The holiday season rewards a little planning. Here's how to make it calmer and cheaper.

## Start with a list and a number

Write down who you're buying for and what you'd like to spend on each person. A budget turns a deal into a decision instead of a temptation.

## Know the big moments

- **Black Friday and Cyber Monday:** strongest for electronics, home and fashion.
- **Early December:** good selection with steady promotions, and plenty of shipping time.
- **Mid-December:** watch shipping cutoffs closely; many retailers publish final dates for standard delivery.
- **After the holidays:** the best time to stock up on wrapping, décor and winter clearance.

## Make shipping part of the deal

A great price doesn't help if it arrives late. Look for free shipping thresholds, in-store pickup, and the retailer's posted holiday delivery dates.

## Gift receipts and returns

Choose retailers with extended holiday return windows, and ask for gift receipts so recipients can exchange easily.

## Browse our picks

See [Seasonal Savings](/seasonal/holiday-gifting) for live holiday offers, updated as new deals arrive and expired ones come down.`,
  },
  {
    slug: "best-home-decor-deals-guide", type: "BEST_OF", category: "furniture-decor", title: "How to find the best home décor deals",
    excerpt: "Where the real savings are on rugs, lighting, bedding and furniture, and when to wait.",
    body: `Home décor is one of the best categories for savings, because prices vary so much across seasons and retailers.

## Big furniture: wait for a holiday weekend

Sofas, beds and dining sets see their deepest discounts around Presidents' Day, Memorial Day, Labor Day and Black Friday. Always check delivery fees, which can cancel out a code.

## Rugs and lighting: compare by size and finish

The same design can vary widely in price across sizes. Measure first, then compare.

## Bedding and bath: January is your month

White sales in January bring the lowest prices of the year on sheets, towels and duvets.

## Small accents: look for multi-buy offers

Pillows, throws and frames are often included in buy-more-save-more promotions.

Browse current offers in [Furniture & Home Décor](/categories/furniture-decor) and [Home & Garden](/categories/home-garden).`,
  },
  {
    slug: "how-we-verify-deals", type: "FEATURE", category: null, title: "How we verify deals, and what “Verified” really means",
    excerpt: "Trust is the whole point. Here's exactly how deals get on The Good Cart and how we label them.",
    body: `Every coupon site says its codes work. We'd rather show you exactly how we decide.

## Where deals come from

Most offers come directly from retailers through the affiliate networks they use to publish promotions. Others are added by our editors or submitted by shoppers and reviewed by a person.

## What "Verified" means

A deal is labeled **Verified** only when someone on our team has confirmed it works, and we show the date we checked. Deals from network feeds start as *not yet verified*. We never mark something verified automatically.

## How expired deals disappear

Each offer has an end date. The moment it passes, the deal comes off the site automatically. If a deal stops working early, shopper reports flag it for our team to re-check.

## How we rank

We rank by real savings, freshness, verification and what other shoppers tell us. What we might earn from a retailer never decides what you see first. Paid placements, if we ever run them, are always labeled **Sponsored**.

## Help us keep it honest

After you copy a code, tell us whether it worked. It takes one tap and helps every shopper after you.`,
  },
];

export const AI_DRAFT = {
  slug: "best-deals-for-families-draft", type: "BEST_OF", category: "kids-baby", title: "Best deals for families this winter",
  excerpt: "Draft prepared by AI for editorial review.",
  body: `## Draft outline (needs editor review)

- Winter clothing for kids: when clearance starts and what to look for
- Indoor activities and entertainment subscriptions
- Meal kits and grocery delivery offers for busy weeks
- Household essentials: subscribe-and-save strategies

> Editor note: confirm every retailer mention against live deals before publishing. Do not publish claims about specific prices that aren't backed by a current offer.`,
};

/**
 * Licensed site photography (Adobe Stock, graded in Photoshop; see the
 * site-visuals README). Applied only where no image has been set yet, so
 * re-running the seed never overwrites an editor's choice.
 */
const IMG = (name: string) => `/images/site/${name}.webp`;
export const VISUALS = {
  categories: {
    "fashion-clothing": [IMG("category-fashion"), "Friends comparing their purchases outside a clothing store"],
    "grocery-food": [IMG("category-grocery"), "A young child helps a parent fill a basket in the produce aisle"],
    "gifts-holidays": [IMG("seasonal-holiday"), "Shopping online on a laptop surrounded by pine branches, pinecones and a red star ornament"],
  },
  seasonal: {
    "holiday-gifting": [IMG("seasonal-holiday"), "Shopping online on a laptop surrounded by pine branches, pinecones and a red star ornament"],
    "black-friday": [IMG("seasonal-weekend-sales"), "A couple laughing together while window-shopping"],
    "cyber-monday": [IMG("category-online-deals"), "Overhead view of someone shopping on a laptop with a coffee, beside a row of cart icons"],
  },
  articles: {
    "holiday-shopping-guide-2026": [IMG("guide-holiday-shopping"), "Hands typing on a laptop at a wooden table decorated for the holidays"],
    "how-to-save-money-shopping-online": [IMG("guide-save-online"), "A laptop, notebook and coffee on a desk, with shopping-cart icons across the table"],
    "best-home-decor-deals-guide": [IMG("guide-window-shopping"), "A couple pausing to look at a shop window display"],
    "best-deals-for-families-draft": [IMG("guide-grocery-budget"), "A child and parent choosing vegetables together at the grocery store"],
  },
} as const satisfies Record<string, Record<string, readonly [string, string]>>;
