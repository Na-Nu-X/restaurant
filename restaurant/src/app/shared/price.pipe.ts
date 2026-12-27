import { Pipe, PipeTransform } from "@angular/core"
import { BRAND } from "../config/brand.config"

// Gets The Formatter
const formatter:Intl.NumberFormat = new Intl.NumberFormat(BRAND.locale, {
    style: "currency",
    currency: BRAND.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
})

// Function For Format The Price In Cents Using The Brand Locale And Currency (For Example From 1250 To "12,50 €")
export function formatPrice(cents:number|null|undefined):string {
    return formatter.format((cents ?? 0) / 100)
}

@Pipe({ name: "price" })
export class PricePipe implements PipeTransform {
    transform(cents:number|null|undefined):string {
        return formatPrice(cents)
    }
}
