import type {Metadata} from "next";
import {Manrope,DM_Sans} from "next/font/google";
import "./globals.css";
const manrope=Manrope({subsets:["latin"],display:"swap",variable:"--font-manrope"});
const dmSans=DM_Sans({subsets:["latin"],display:"swap",variable:"--font-dm-sans"});
export const metadata:Metadata={
 title:"BalcaoExpress | Serviços empresariais ACJL",
 description:"Descubra e solicite serviços fiscais, contabilísticos e empresariais da ACJL — Contabilidade & Serviços, em Moçambique.",
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="pt-MZ" className={`${manrope.variable} ${dmSans.variable}`}><body>{children}</body></html>;
}