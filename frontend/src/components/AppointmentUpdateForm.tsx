import React, { useEffect, useState } from "react";
import axios from "../utils/axios_config";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ChevronDownIcon } from "lucide-react";
import { authClient } from "../lib/auth-client";
import { useNavigate } from "react-router-dom";

interface Appointment {
  start?: string;
  end?: string;
  platform?:
    | "website"
    | "phone"
    | "in-person"
    | "whatsapp"
    | "instagram"
    | "";
  type?: "consultation" | "treatment" | "maintenance" | "";
  status?: "completed" | "cancelled" | "rescheduled" | "";
  scheduleBy?: string;
}

interface AppointmentUpdateProps {
  appointmentId?: string | null;
}

/* ------------------------------------------------------------------ */
/* Helper: combine a Date object with a HH:mm[:ss] string               */
/* Returns undefined when either part is missing                         */
const combineDateTime = (
  date: Date | undefined,
  time: string
): string | undefined => {
  if (!date || !time) return undefined;
  const [h, m, s = "0"] = time.split(":");
  const combined = new Date(date);
  combined.setHours(+h, +m, +s, 0);
  return combined.toISOString();
};

/* ------------------------------------------------------------------ */
const AppointmentUpdateForm: React.FC<AppointmentUpdateProps> = ({
  appointmentId,
}) => {
  const navigate = useNavigate();

  /* ---------- State ------------------------------------------------ */
  const [startDate, setStartDate] = useState<Date>();
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [scheduleBy, setScheduleBy] = useState("");
  const [platform, setPlatform] = useState<Appointment["platform"]>("");
  const [type, setType] = useState<Appointment["type"]>("");
  const [status, setStatus] = useState<Appointment["status"]>("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | null>(
    null
  );

  /* ---------- Fetch current user (once) --------------------------- */
  useEffect(() => {
    let mounted = true; // <-- cleanup guard

    const fetchSession = async () => {
      const { data: sessionData, error } = await authClient.getSession();
      if (error) {
        console.error(error);
        return;
      }
      if (mounted && sessionData?.user?.username) {
        setScheduleBy(sessionData.user.username);
      }
    };

    fetchSession();

    // Cleanup: reset all state when component unmounts
    return () => {
      mounted = false;
      setStartDate(undefined);
      setStartTime("10:00");
      setEndTime("11:00");
      setScheduleBy("");
      setPlatform("");
      setType("");
      setStatus("");
      setLoading(false);
      setMessage("");
      setMessageType(null);
    };
  }, []); // authClient is static; safe to omit from deps

  /* ---------- Form submit ---------------------------------------- */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!appointmentId) {
      setMessage("Missing appointment ID.");
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("");
    setMessageType(null);

    try {
      const payload: Partial<Appointment> = {
        ...(combineDateTime(startDate, startTime) && {
          start: combineDateTime(startDate, startTime),
        }),
        ...(combineDateTime(startDate, endTime) && {
          end: combineDateTime(startDate, endTime),
        }),
        ...(platform && { platform }),
        ...(type && { type }),
        ...(status && { status }),
        scheduleBy,
      };

      const controller = new AbortController(); // optional cancellation token
      const resp = await axios.put(
        `/api/appointments/${appointmentId}`,
        payload,
        {
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        }
      );

      if (resp.status >= 200 && resp.status < 300) {
        setMessage("Appointment updated successfully!");
        setMessageType("success");
        navigate("/");
      } else {
        console.error("Unexpected response:", resp);
        alert(`Request failed: ${JSON.stringify(resp.data)}`);
      }
    } catch (err: any) {
      console.error(err);
      setMessage(err.response?.data?.message ?? "Failed to update appointment.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- Render ------------------------------------------------ */
  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded-lg">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">
        Update Appointment
      </h2>

      {message && (
        <div
          className={`mb-4 p-3 rounded ${
            messageType === "success"
              ? "bg-green-100 text-green-700"
              : "bg-red-100 text-red-700"
          }`}
        >
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* ----- Date picker ----- */}
        <div className="space-y-2">
          <Label>Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-between">
                {startDate ? startDate.toLocaleDateString("en-GB") : "Select date"}
                <ChevronDownIcon className="h-4 w-4 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={startDate} onSelect={setStartDate} />
            </PopoverContent>
          </Popover>
        </div>

        {/* ----- Times ----- */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Start Time</Label>
            <Input
              type="time"
              step="1"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>End Time</Label>
            <Input
              type="time"
              step="1"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        </div>

        {/* ----- Select fields (platform, type, status) ----- */}
        {[
          {
            id: "platform",
            label: "Platform",
            value: platform,
            setter: setPlatform,
            options: [
              "",
              "website",
              "phone",
              "in-person",
              "whatsapp",
              "instagram",
            ],
          },
          {
            id: "type",
            label: "Type",
            value: type,
            setter: setType,
            options: ["", "consultation", "treatment", "maintenance"],
          },
          {
            id: "status",
            label: "Status",
            value: status,
            setter: setStatus,
            options: ["", "completed", "cancelled", "rescheduled"],
          },
        ].map(({ id, label, value, setter, options }) => (
          <div key={id} className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <select
              id={id}
              value={value}
              onChange={(e) => setter(e.target.value as any)}
              className="w-full px-3 py-2 border rounded capitalize"
            >
              {options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt ? opt.charAt(0).toUpperCase() + opt.slice(1) : `Select ${label}`}
                </option>
              ))}
            </select>
          </div>
        ))}

        {/* ----- Submit button ----- */}
        <div className="flex justify-center">
          <Button
            type="submit"
            disabled={loading}
            className={`py-2 px-4 rounded text-white font-medium ${
              loading ? "bg-gray-400 cursor-not-allowed" : "bg-gray-600 hover:bg-gray-700"
            }`}
          >
            {loading ? (
              <span className="flex items-center">
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Updating…
              </span>
            ) : (
              "Update Appointment"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AppointmentUpdateForm;