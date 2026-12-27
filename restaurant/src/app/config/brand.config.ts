export type SocialNetwork = "instagram" | "facebook" | "tiktok" | "x" | "youtube"
export type PaymentMethod = "visa" | "mastercard" | "amex" | "discover" | "diners_club" | "jcb"

export interface BrandConfig {
    name:string, // Restaurant Name
    description:string, // SEO Description
    logo:{ src:string, alt:string }|null, // Brand Logo

    // Hero Section
    hero:{
        title:string,
        subtitle:string,
        image:string,
        imageSmall?:string,
        imageAlt:string,
        highlights:{ icon:string, text:string }[]
    },

    contact:{
        email:string,
        phone:string,
        phoneDisplay:string // Human Readable Format
    },

    address:{
        street:string,
        postalCode:string,
        city:string,
        country:string,
        mapEmbedUrl:string,
        mapLink:string
    },

    social:Partial<Record<SocialNetwork, string>>,
    paymentMethods:PaymentMethod[],

    // Checkout Settings
    checkout:{
        tipOptions:number[],
        defaultTipPercent:number
    },

    locale:string,
    currency:string
}

// Defines The Brand Config
export const BRAND:BrandConfig = {
    name: "Reštaurácia",
    description: "Denné menu, rozvoz jedla a online objednávky. Objednajte si obľúbené jedlá rýchlo a jednoducho.",

    logo: null,

    hero: {
        title: "Poctivé jedlo, doručené až k vám domov.",
        subtitle: "Vyberte si z nášho menu, objednajte online za pár kliknutí a zaplaťte kartou alebo pri doručení.",
        image: "images/hero.webp",
        imageSmall: "images/hero-sm.webp",
        imageAlt: "Čerstvo pripravené jedlo z našej kuchyne",

        highlights: [
            { icon: "fa-solid fa-credit-card", text: "Kartou alebo pri doručení" },
            { icon: "fa-solid fa-location-dot", text: "Sledovanie objednávky" },
            { icon: "fa-solid fa-utensils", text: "Denné obedové menu" }
        ]
    },

    contact: {
        email: "behulpatrik@gmail.com",
        phone: "+421000123456",
        phoneDisplay: "+421 000 123 456"
    },

    address: {
        street: "Mlynské nivy 5/A",
        postalCode: "821 08",
        city: "Bratislava",
        country: "Slovensko",
        mapEmbedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d170411.37760859914!2d16.950700206516654!3d48.135737106169756!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x476c89360aca6197%3A0x631f9b82fd884368!2sBratislava!5e0!3m2!1sen!2ssk!4v1784274678048!5m2!1sen!2ssk",
        mapLink: "https://maps.google.com/?q=Mlynsk%C3%A9+nivy+5%2FA%2C+Bratislava"
    },

    social: {
        instagram: "https://www.instagram.com/",
        facebook: "https://www.facebook.com/",
        tiktok: "https://www.tiktok.com/"
    },

    paymentMethods: ["visa", "mastercard", "amex", "discover", "diners_club", "jcb"],

    checkout: {
        tipOptions: [0, 5, 10, 15],
        defaultTipPercent: 10
    },

    locale: "sk-SK",
    currency: "EUR"
}
