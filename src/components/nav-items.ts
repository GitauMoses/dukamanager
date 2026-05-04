import { ShoppingCart, Package, Users, Smartphone, MoreHorizontal, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { href: "/sell", label: "Sell", icon: ShoppingCart },
  { href: "/stock", label: "Stock", icon: Package },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/mpesa", label: "M-PESA", icon: Smartphone },
  { href: "/more", label: "More", icon: MoreHorizontal },
];
