import { api } from "../http.ts";

const printers = [
  {
    display_name: "Printer near 105 (1st floor)",
    cups_name: "printer-105",
    ipp: "ipp://printer-105",
  },
  {
    display_name: "Printer near the library (3rd floor)",
    cups_name: "printer-lib",
    ipp: "ipp://printer-lib",
  },
  {
    display_name: "Принтер в общежитии №2",
    cups_name: "printer-dorm2",
    ipp: "ipp://printer-dorm2",
  },
];

const scanners = [
  {
    display_name: "Scanner near 105 (1st floor)",
    name: "scanner-105",
    escl: "http://scanner-105/eSCL",
  },
  {
    display_name: "Scanner in the library",
    name: "scanner-lib",
    escl: "http://scanner-lib/eSCL",
  },
];

export function printersHandlers() {
  return [
    api.printers.get("/print/get_printers", ({ response }) =>
      response(200).json(printers),
    ),
    api.printers.get("/print/get_printers_status", ({ response }) =>
      response(200).json([
        {
          printer: printers[0],
          offline: false,
          paper_percentage: 80,
          toner_percentage: 45,
        },
        {
          printer: printers[1],
          offline: false,
          paper_percentage: 10,
          toner_percentage: 90,
        },
        {
          printer: printers[2],
          offline: true,
          paper_percentage: null,
          toner_percentage: null,
        },
      ]),
    ),
    api.printers.get("/scan/get_scanners", ({ response }) =>
      response(200).json(scanners),
    ),
    api.printers.get("/scan/debug/get_scanners_status", ({ response }) =>
      response(200).json([
        { scanner: scanners[0], offline: false },
        { scanner: scanners[1], offline: true },
      ]),
    ),
  ];
}
