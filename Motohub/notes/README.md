# SYSTEM – To-Do List (From Panel Recommendations)

## ✅ COMPLETED TASKS

### From Panel 1 (Sir Ic)
- ✓ Add an audit trail or edit button so users can undo parts not yet taken and provide a reason for changes
- ✓ Include mechanics in the Mechanic Head section
- ✓ When stock is undone, it must be incremented again
- ✓ Allow mechanic heads to view:
  - Daily work done
  - Most-used parts
  - Task completion speed
- ✓ Filter by month/day
- ✓ For users: only the "disable" function should be available
- ✓ DSS Draft of Periods:
  - **Frequently used materials (ranked by usage)** - `DecisionSupport.jsx` lines 105-175
  - **Profitable services (ranked by availed services)** - `DecisionSupport.jsx` lines 176-215
  - **Provide suggestions based on observed data** - `DecisionSupport.jsx` lines 285-340
- ✓ DSS shows data grouped into periods (week, month, quarter, year) with proper filtering - `DecisionSupport.jsx` lines 69-103
- ✓ DSS displays monthly trends for services and parts requests - `DecisionSupport.jsx` lines 535-580
- ✓ **For customers: track and report number of availed services**
  - `UserDashboard.jsx`: Added "Total Services Availed" stat card showing total service count across all vehicles
  - `MyCars.jsx`: Each vehicle card displays service count per vehicle
  - `ServiceHistory.jsx`: Statistics summary section shows total services, completed, pending, and vehicles serviced

### From Panel 2 (Maam Essel)
- ✓ During login, require driver's license upload for customers
- ✓ Admin must verify accounts before approval
- ✓ Remove revenue
- ✓ **DSS displays current stock of all products (quantity only, not monetary value)** - `DecisionSupport.jsx` lines 574-625
- ✓ **All products included in DSS** - Fetches complete inventory collection, sorted alphabetically
- ✓ **In PI, add labels and categorize data by month** - `AdminDashboard.jsx` has monthly service/parts trend charts
- ✓ **Evaluate mechanic head performance daily** - `AdminDashboard.jsx` lines 840-920 (with today/week/month filters)
- ✓ Mechanic head dashboard shows daily, weekly, monthly work metrics - `MechanicHeadDashboard.jsx` complete analytics
- ✓ **Add date filter for pending tasks** - `PendingReports.jsx` lines 455-464 (DatePicker.RangePicker with start/end dates)
- ✓ **Each pending task shows:**
  - **Actual date** - Created timestamp displayed in task info panel
  - **Service status** - Current status (Pending/Completed) shown
  - **Reason for delay** - delayReason field displayed with AlertCircle icon
  - Implementation: `PendingReports.jsx` lines 560-595 (Task Info panel in report cards)

### From Panel 3 (Maam Pauline)
- ✓ **Service fee / labor cost should be entered by the approving person (input)** - `AdminRequests.jsx` lines 1144-1166
  - Approval flow includes labor cost input field with ₱ prefix
  - Saved as `laborCost` and `serviceFee` fields in request documents
  - Displayed in service reports cost breakdown section
- ✓ Integrated parts request submission into service report workflow
- ✓ Merged Submit Request button into main submit buttons (ServiceReportModal & EditReportModal)
- ✓ **Include Date Received and Date Released of the car**
  - `ServiceReportModal.jsx`: Date fields added (dateReceived required, dateReleased optional)
  - `EditReportModal.jsx`: Edit functionality for both date fields
  - `PendingReports.jsx`: Displays dates in report details (green for received, red for released)
  - Auto-sets dateReleased when completing report if not manually set
  - Validates dateReceived before allowing completion
  - `AllServiceReports.jsx`: Date fields displayed in report details modal
  - `ServiceHistory.jsx`: Service Timeline section shows both dates (desktop & mobile views)

---

## 📋 PENDING TASKS

None - All panel requirements completed!
