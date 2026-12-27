import { Component, computed, input } from "@angular/core"

import type { StatusResponse } from "../../services/status"
import type { InputSignal, Signal } from "@angular/core"

@Component({
    selector: "app-status-badge",

    template: `
        @if(status(); as s) {
            @if(s.success) {
                <span class="badge" [class.badge--success]="s.is_open" [class.badge--danger]="!s.is_open" [class.large]="size() === 'lg'">
                <span class="badge__dot" [class.pulse]="s.is_open" aria-hidden="true"></span>
                <span>{{ label() }}</span>
                </span>
            }
        } 
            
        @else {
            <span class="badge" [class.large]="size() === 'lg'" aria-hidden="true">&nbsp;</span>
        }
    `,
    styles: `
        :host { display: inline-flex; }
        .large { padding: var(--space-2) var(--space-4); font-size: var(--text-sm); }
        .pulse { animation: pulse 2s ease-out infinite; }

        @keyframes pulse {
            0% { box-shadow: 0 0 0 0 color-mix(in oklab, currentColor 50%, transparent); }
            70%, 100% { box-shadow: 0 0 0 6px transparent; }
        }
    `
})
export class StatusBadge {
    readonly status:InputSignal<StatusResponse|null|undefined> = input<StatusResponse|null|undefined>(null) // Gets The Status
    readonly size:InputSignal<"md"|"lg"> = input<"md"|"lg">("md") // Gets The Size
    readonly compact:InputSignal<boolean> = input<boolean>(false) // Omits The Closure Reason

    // Gets The Label
    readonly label:Signal<string> = computed<string>(() => {
        const s:StatusResponse|null|undefined = this.status() // Gets The Status

        if(!s) return ""

        const title:string = s.status || (s.is_open ? "Otvorené" : "Zatvorené") // Gets The Title

        if(s.is_open && s.open_till) return `${title} · do ${s.open_till}`
        if(!s.is_open && s.next_open) return `${title} · otvárame o ${s.next_open}`
        if(!s.is_open && s.reason && !this.compact()) return `${title} · ${s.reason}`
        return title
    })
}
