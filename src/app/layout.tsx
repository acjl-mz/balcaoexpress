import type {Metadata} from "next";
import {Inter} from "next/font/google";
import "./globals.css";

const inter=Inter({subsets:["latin"],display:"swap",variable:"--font-inter"});
export const metadata:Metadata={
 title:"BalcaoExpress | Serviços empresariais ACJL",
 description:"Descubra e solicite serviços fiscais, contabilísticos e empresariais da ACJL — Contabilidade & Serviços, em Moçambique.",
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="pt-MZ" className={inter.variable}><body>{children}</body></html>;
}