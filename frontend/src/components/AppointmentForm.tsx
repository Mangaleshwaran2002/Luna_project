import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AppointmentData } from "../types";
// shadcn/ui imports
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { ChevronDownIcon, ArrowLeft } from "lucide-react";

import axios from "../utils/axios_config";

/* -------------------------------------------------------------------------- */
/*                               Constants                                   */
/* -------------------------------------------------------------------------- */
const CATEGORIES = [
  "Skin brightening treatment",
  "Hyperpigmentation treatment",
  "Hair regrowth Treatment",
  "Skin reguvination treatment",
  "Dark neck treatment",
  "Lip pigmentation treatment",
  "Perioral pigmentation treatment",
  "Peri orbital pigmentation treatment",
  "Melasma treatment",
];

const SUB_CATEGORIES = [
  "Advance Hydra Facial",
  "Dermaplaning",
  "PRP",
  "Chemical Peel",
  "Gluta Mesotherapy",
  "Cryo therapy",
  "Bio light therapy",
  "Gluta Hydra Facial",
];

/* -------------------------------------------------------------------------- */
/*                              Component                                    */
/* -------------------------------------------------------------------------- */
const AppointmentForm: React.FC = () => {
  const navigate = useNavigate();

  /* ---------- Mount tracking (avoid state updates after unmount) ----------- */
  const isMounted = useRef(true);
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  /* --------------------------- Form state -------------------------------- */
  const [formData, setFormData] = useState<
    Omit<AppointmentData, "start" | "end">
  >({
    client: {
      name: "",
      age: "",
      gender: "female",
      contact: "+91",
      address: "",
    },
    platform: "website",
    type: "consultation",
    status: "scheduled",
    notes: "",
    category: "",
    sub_category: "",
  });

  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [startTime, setStartTime] = useState<string>("10:00:00");
  const [endTime, setEndTime] = useState<string>("11:00:00");

  const [responseMessage, setResponseMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  /* --------------------------- Handlers ---------------------------------- */

  // Category / Sub‑category
  const handleCategoryChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      category: value,
      sub_category: "", // reset sub‑category when category changes
    }));
  };

  const handleSubCategoryChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      sub_category: value,
    }));
  };

  // Gender selector (shadcn/ui Select)
  const handleClientSelectChange = (value: "male" | "female") => {
    setFormData((prev) => ({
      ...prev,
      client: {
        ...prev.client,
        gender: value,
      },
    }));
  };

  // ----- Safe client field change (typed) -----
  type ClientKey = keyof typeof formData.client; // "name" | "age" | "gender" | "contact" | "address"

  const handleClientChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target as { name: ClientKey; value: string };
    setFormData((prev) => ({
      ...prev,
      client: {
        ...prev.client,
        [name]: value,
      },
    }));
  };

  // Top‑level fields (platform, type, notes, status, etc.)
  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // ----- Date‑time helper -------------------------------------------------
  const combineDateTime = (date: Date | undefined, time: string): string | "" => {
    if (!date || !time) return "";
    console.log(`time.split : ${time.split(":")}`);
    const [hours = "0", minutes = "0", seconds = "0"] = time.split(":");
    const combined = new Date(date);
    combined.setHours(
      Number(hours),
      Number(minutes),
      Number(seconds),
      0
    );
    return combined.toISOString();
  };

  // ----- Validation -------------------------------------------------------
  const validateForm = (): boolean => {
    if (!formData.category) {
      setResponseMessage("Error: Please select a category");
      return false;
    }
    if (!formData.sub_category) {
      setResponseMessage("Error: Please select a sub‑category");
      return false;
    }
    return true;
  };

  // ----- Submit -----------------------------------------------------------
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!validateForm()) return;

    const start = combineDateTime(startDate, startTime);
    const end = combineDateTime(startDate, endTime);

    if (!start || !end) {
      setResponseMessage("Please select both start and end date & time.");
      return;
    }

    const payload: AppointmentData = {
      ...formData,
      start,
      end,
    };

    setIsSubmitting(true);
    try {
      const response = await axios.post("/api/appointments", payload, {
        headers: { "Content-Type": "application/json" },
      });

      if (!isMounted.current) return; // component already gone

      if (response.status === 201) {
        setResponseMessage("Appointment created successfully!");
        navigate("/");
      } else {
        setResponseMessage(
          `Error creating appointment: ${response.statusText}`
        );
      }
    } catch (error) {
      if (!isMounted.current) return;
      setResponseMessage(
        `Error: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    } finally {
      if (isMounted.current) setIsSubmitting(false);
    }
  };

  /* ---------------------------------------------------------------------- */
  /*                               Render                                   */
  /* ---------------------------------------------------------------------- */
  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl mx-auto p-6 bg-white shadow-lg rounded-lg space-y-4 sm:space-y-8 my-2 sm:my-4"
    >
      {/* Back button */}
      <Button className="px-2 sm:px-5" onClick={() => navigate("/")}>
        <ArrowLeft />
        back
      </Button>

      <h2 className="text-2xl font-bold text-gray-800 text-center">
        Book a New Appointment
      </h2>

      {/* ==================== Client Information ==================== */}
      <fieldset className="border border-gray-300 rounded-md p-6 space-y-4">
        <legend className="text-lg font-semibold text-gray-700 px-2">
          Client Information
        </legend>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Name */}
          <div className="space-y-1">
            <Label htmlFor="client-name">Name</Label>
            <Input
              id="client-name"
              name="name"
              value={formData.client.name}
              onChange={handleClientChange}
              required
            />
          </div>

          {/* Age */}
          <div className="space-y-1">
            <Label htmlFor="client-age">Age</Label>
            <Input
              id="client-age"
              name="age"
              type="number"
              value={formData.client.age}
              onChange={handleClientChange}
              required
            />
          </div>

          {/* Gender */}
          <div className="space-y-1">
            <Label htmlFor="client-gender">Gender</Label>
            <Select
              name="gender"
              value={formData.client.gender}
              onValueChange={handleClientSelectChange}
              required
            >
              <SelectTrigger className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
                <SelectValue placeholder="Select Gender" />
              </SelectTrigger>

              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Gender</SelectLabel>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {/* Contact */}
          <div className="space-y-1">
            <Label htmlFor="client-contact">Contact</Label>
            <Input
              id="client-contact"
              name="contact"
              type="tel"
              value={formData.client.contact}
              onChange={handleClientChange}
              required
            />
          </div>

          {/* Address (full width) */}
          <div className="md:col-span-2 space-y-1">
            <Label htmlFor="client-address">Address</Label>
            <Input
              id="client-address"
              name="address"
              value={formData.client.address}
              onChange={handleClientChange}
            />
          </div>
        </div>
      </fieldset>

      {/* ==================== Appointment Details ==================== */}
      <fieldset className="border border-gray-300 rounded-md p-6 space-y-6">
        <legend className="text-lg font-semibold text-gray-700 px-2">
          Appointment Details
        </legend>

        {/* Date picker */}
        <Label>Date</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-full justify-between font-normal">
              {startDate ? startDate.toLocaleDateString("en-GB") : "Select date"}
              <ChevronDownIcon className="h-4 w-4 opacity-50" />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={startDate} onSelect={setStartDate} initialFocus />
          </PopoverContent>
        </Popover>

        {/* Time fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Start Time */}
          <div className="space-y-4">
            <Label>Start Time</Label>
            <Input
              type="time"
              step="1"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="bg-background [&::-webkit-calendar-picker-indicator]:hidden"
            />
          </div>

          {/* End Time */}
          <div className="space-y-4">
            <Label>End Time</Label>
            <Input
              type="time"
              step="1"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="bg-background [&::-webkit-calendar-picker-indicator]:hidden"
            />
          </div>
        </div>

        {/* Category */}
        <div className="space-y-1">
          <Label htmlFor="category">Category</Label>
          <Select
            required
            name="category"
            value={formData.category}
            onValueChange={handleCategoryChange}
          >
            <SelectTrigger className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>

            <SelectContent>
              <SelectGroup>
                <SelectLabel>Category</SelectLabel>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/* Sub‑Category */}
        <div className="space-y-1">
          <Label htmlFor="sub_category">Sub‑Category</Label>
          <Select
            required
            name="sub_category"
            value={formData.sub_category}
            onValueChange={handleSubCategoryChange}
            disabled={!formData.category}
          >
            <SelectTrigger className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
              <SelectValue placeholder="Select a sub‑category" />
            </SelectTrigger>

            <SelectContent>
              <SelectGroup>
                <SelectLabel>Sub‑Category</SelectLabel>
                {SUB_CATEGORIES.map((subCat) => (
                  <SelectItem key={subCat} value={subCat}>
                    {subCat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {!formData.category && (
            <p className="mt-1 text-sm text-gray-500">
              Select a category first
            </p>
          )}
        </div>

        {/* Platform */}
        <div className="space-y-1">
          <Label htmlFor="platform">Platform</Label>
          <select
            id="platform"
            name="platform"
            value={formData.platform}
            onChange={handleInputChange}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="website">Website</option>
            <option value="phone">Phone</option>
            <option value="in-person">In‑Person</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="instagram">Instagram</option>
          </select>
        </div>

        {/* Type */}
        <div className="space-y-1">
          <Label htmlFor="type">Type</Label>
          <select
            id="type"
            name="type"
            value={formData.type}
            onChange={handleInputChange}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="consultation">Consultation</option>
            <option value="treatment">Treatment</option>
            <option value="maintenance">Maintenance</option>
          </select>
        </div>

        {/* Notes */}
        <div className="space-y-1">
          <Label htmlFor="notes">Notes</Label>
          <textarea
            id="notes"
            name="notes"
            value={formData.notes}
            onChange={handleInputChange}
            rows={3}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </fieldset>

      {/* ==================== Submit ==================== */}
      <div className="flex flex-col items-center">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white"
        >
          {isSubmitting ? "Saving…" : "Submit Appointment"}
        </Button>

        {responseMessage && (
          <p
            className={
              responseMessage.startsWith("Error")
                ? "mt-4 text-sm text-red-600 font-medium"
                : "mt-4 text-sm text-green-600 font-medium"
            }
          >
            {responseMessage}
          </p>
        )}
      </div>
    </form>
  );
};

export default AppointmentForm;