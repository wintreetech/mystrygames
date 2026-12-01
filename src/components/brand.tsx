import Link from "next/link";

export function VaultSeal({ size = 30 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <path d="M22 2.5 41.5 22 22 41.5 2.5 22 22 2.5Z" stroke="currentColor" strokeWidth="1"/>
    <path d="M22 7.5 36.5 22 22 36.5 7.5 22 22 7.5Z" stroke="currentColor" strokeOpacity=".45"/>
    <path d="M12 22s3.5-6.5 10-6.5S32 22 32 22s-3.5 6.5-10 6.5S12 22 12 22Z" stroke="currentColor" strokeWidth="1.2"/>
    <circle cx="22" cy="22" r="3" stroke="currentColor" strokeWidth="1.1"/><circle cx="22" cy="22" r="1.15" fill="currentColor"/>
  </svg>;
}

export function Brand() {
  return <Link className="brand" href="/" aria-label="MysteryVault home"><VaultSeal size={36}/><span>Mystery<span>Vault</span></span></Link>;
}
