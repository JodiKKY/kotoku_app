import { all } from "country-codes-list";

export type Country = { code: string; name: string; dial: string; flag: string };

const flagOf = (code: string) =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));

export const countries: Country[] = all()
  .map((c: any) => ({
    code: c.countryCode as string,
    name: c.countryNameEn as string,
    dial: String(c.countryCallingCode),
    flag: flagOf(c.countryCode),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export const getCountry = (code?: string) => countries.find((c) => c.code === code);
export const dialFor = (code?: string) => getCountry(code)?.dial ?? "";