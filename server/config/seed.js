import bcrypt from 'bcryptjs';
import {
  Complaint,
  ComplaintStatusHistory,
  Department,
  Feedback,
  User,
  getNextComplaintCode,
} from '../models/index.js';

const DEFAULT_DEPARTMENTS = [
  {
    name: 'Water Department',
    code: 'WATER',
    description: 'Potable water supply, burst mains, pipeline leaks, and valve maintenance.',
    sla_hours: 24,
    contact_email: 'water@civicfix.gov.example',
  },
  {
    name: 'Road Maintenance',
    code: 'ROADS',
    description: 'Potholes, asphalt resurfacing, footpaths, signage, and speed breakers.',
    sla_hours: 72,
    contact_email: 'roads@civicfix.gov.example',
  },
  {
    name: 'Sanitation Department',
    code: 'SANIT',
    description: 'Solid waste collection, overflowing bins, public sanitation, and sweeping.',
    sla_hours: 24,
    contact_email: 'sanitation@civicfix.gov.example',
  },
  {
    name: 'Electrical Department',
    code: 'ELEC',
    description: 'Street lights, feeder pillars, exposed cables, and public electrical safety.',
    sla_hours: 36,
    contact_email: 'electrical@civicfix.gov.example',
  },
  {
    name: 'Drainage Department',
    code: 'DRAIN',
    description: 'Stormwater drains, clogged culverts, sewage overflow, and flood mitigation.',
    sla_hours: 36,
    contact_email: 'drainage@civicfix.gov.example',
  },
  {
    name: 'General Administration',
    code: 'ADMIN',
    description: 'Cross-departmental public safety, civic facilities, and municipal coordination.',
    sla_hours: 72,
    contact_email: 'admin@civicfix.gov.example',
  },
];

export async function seedInitialData() {
  // 1. Ensure 6 departments exist
  for (const dept of DEFAULT_DEPARTMENTS) {
    await Department.findOneAndUpdate(
      { code: dept.code },
      { $setOnInsert: dept },
      { upsert: true, new: true },
    );
  }

  const waterDept = await Department.findOne({ code: 'WATER' });
  const roadDept = await Department.findOne({ code: 'ROADS' });
  const elecDept = await Department.findOne({ code: 'ELEC' });

  // 2. Provision default demo Admin, Staff, and Citizen accounts if missing
  let adminUser = await User.findOne({ email: 'admin@civicfix.gov' });
  if (!adminUser) {
    adminUser = await User.create({
      full_name: 'Municipal Administrator',
      email: 'admin@civicfix.gov',
      password_hash: await bcrypt.hash('Admin@12345', 10),
      phone: '+91 9000000001',
      city: 'Chennai',
      state: 'Tamil Nadu',
      role: 'admin',
      is_active: true,
    });
  }

  let staffUser = await User.findOne({ email: 'staff@civicfix.gov' });
  if (!staffUser) {
    staffUser = await User.create({
      full_name: 'Arjun Kumar (Field Officer)',
      email: 'staff@civicfix.gov',
      password_hash: await bcrypt.hash('Staff@12345', 10),
      phone: '+91 9000000002',
      city: 'Chennai',
      state: 'Tamil Nadu',
      role: 'staff',
      department_id: waterDept?._id || null,
      is_active: true,
    });
  }

  let citizenUser = await User.findOne({ email: 'citizen@civicfix.gov' });
  if (!citizenUser) {
    citizenUser = await User.create({
      full_name: 'Priya Sundaram',
      email: 'citizen@civicfix.gov',
      password_hash: await bcrypt.hash('Citizen@12345', 10),
      phone: '+91 9876543210',
      address: '14, 2nd Avenue, Anna Nagar East',
      city: 'Chennai',
      state: 'Tamil Nadu',
      role: 'citizen',
      is_active: true,
    });
  }

  // 3. Seed 4 clearly tagged sample complaints (is_seed: true) only if collection is empty
  const existingCount = await Complaint.countDocuments();
  if (existingCount === 0) {
    const now = Date.now();

    const c1 = await Complaint.create({
      complaint_code: await getNextComplaintCode(),
      citizen_id: citizenUser._id,
      department_id: waterDept?._id,
      assigned_staff_id: staffUser._id,
      title: 'Main water pipeline burst near Anna Nagar Roundtana',
      description: 'Clean water leaking continuously from underground main line near the bus shelter.',
      category: 'Water Leakage',
      priority: 'urgent',
      ai_suggested_priority: 'urgent',
      priority_approved: true,
      status: 'Closed',
      location_name: 'Anna Nagar East',
      address: '2nd Avenue Service Road, Anna Nagar East',
      city: 'Chennai',
      state: 'Tamil Nadu',
      latitude: 13.085,
      longitude: 80.2101,
      contact_name: citizenUser.full_name,
      contact_phone: citizenUser.phone,
      contact_email: citizenUser.email,
      admin_remarks: 'Emergency repair crew dispatched and pressure tested.',
      resolution_remarks: 'Replaced burst collar and verified pipeline pressure.',
      admin_verification: {
        verified_by: adminUser._id,
        verified_by_name: adminUser.full_name,
        verified_at: new Date(now - 36 * 3600 * 1000),
        decision: 'accepted',
        remarks: 'Repair verified with site pressure readings.',
      },
      citizen_confirmation: {
        solved: true,
        rating: 5,
        comments: 'Leak was stopped quickly and the road was cleaned up.',
        confirmed_at: new Date(now - 24 * 3600 * 1000),
      },
      due_at: new Date(now - 72 * 3600 * 1000),
      resolved_at: new Date(now - 36 * 3600 * 1000),
      closed_at: new Date(now - 24 * 3600 * 1000),
      is_seed: true,
      created_at: new Date(now - 96 * 3600 * 1000),
    });

    await ComplaintStatusHistory.insertMany([
      { complaint_id: c1._id, previous_status: null, new_status: 'Submitted', stage_label: 'Complaint Submitted', updated_by: citizenUser._id, remarks: 'Complaint submitted.' },
      { complaint_id: c1._id, previous_status: 'Submitted', new_status: 'Under Review', stage_label: 'Admin Review', updated_by: adminUser._id, remarks: 'Reviewed main line burst report.' },
      { complaint_id: c1._id, previous_status: 'Under Review', new_status: 'Approved', stage_label: 'Approved', updated_by: adminUser._id, remarks: 'Approved for urgent repair.' },
      { complaint_id: c1._id, previous_status: 'Approved', new_status: 'Assigned', stage_label: 'Department Assigned', updated_by: adminUser._id, remarks: 'Assigned to Water Department.' },
      { complaint_id: c1._id, previous_status: 'Assigned', new_status: 'Ongoing', stage_label: 'Work Started', updated_by: staffUser._id, remarks: 'Isolated valve and replaced collar.' },
      { complaint_id: c1._id, previous_status: 'Ongoing', new_status: 'Resolution Submitted', stage_label: 'Resolution Submitted', updated_by: staffUser._id, remarks: 'Pipeline repaired and line pressure verified.' },
      { complaint_id: c1._id, previous_status: 'Resolution Submitted', new_status: 'Resolved', stage_label: 'Admin Verified', updated_by: adminUser._id, remarks: 'Verified repair evidence.' },
      { complaint_id: c1._id, previous_status: 'Resolved', new_status: 'Closed', stage_label: 'Complaint Closed', updated_by: citizenUser._id, remarks: 'Citizen confirmed issue solved (5/5★).' },
    ]);

    await Feedback.create({
      complaint_id: c1._id,
      citizen_id: citizenUser._id,
      department_id: waterDept?._id,
      rating: 5,
      is_issue_solved: true,
      comments: 'Leak was stopped quickly and the road was cleaned up.',
      admin_reviewed: true,
    });

    const c2 = await Complaint.create({
      complaint_code: await getNextComplaintCode(),
      citizen_id: citizenUser._id,
      department_id: roadDept?._id,
      assigned_staff_id: staffUser._id,
      title: 'Deep pothole cluster outside Government High School gate',
      description: 'Three deep water-logged potholes near the school pedestrian crossing.',
      category: 'Road Damage',
      priority: 'high',
      ai_suggested_priority: 'high',
      priority_approved: true,
      status: 'Ongoing',
      location_name: 'T. Nagar',
      address: 'Venkatanarayana Road, T. Nagar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      latitude: 13.0418,
      longitude: 80.2341,
      contact_name: citizenUser.full_name,
      contact_phone: citizenUser.phone,
      contact_email: citizenUser.email,
      admin_remarks: 'Prioritized due to school zone safety.',
      due_at: new Date(now + 12 * 3600 * 1000),
      is_seed: true,
      created_at: new Date(now - 48 * 3600 * 1000),
    });

    await ComplaintStatusHistory.insertMany([
      { complaint_id: c2._id, previous_status: null, new_status: 'Submitted', updated_by: citizenUser._id, remarks: 'Complaint submitted.' },
      { complaint_id: c2._id, previous_status: 'Submitted', new_status: 'Assigned', updated_by: adminUser._id, remarks: 'Assigned to Road Maintenance.' },
      { complaint_id: c2._id, previous_status: 'Assigned', new_status: 'Ongoing', updated_by: staffUser._id, remarks: 'Area barricaded; cold-mix patching underway.' },
    ]);

    const c3 = await Complaint.create({
      complaint_code: await getNextComplaintCode(),
      citizen_id: citizenUser._id,
      department_id: elecDept?._id,
      assigned_staff_id: staffUser._id,
      title: 'Six street lights out along Canal Bank Road',
      description: 'Entire stretch near the pedestrian bridge is dark after 6:30 PM.',
      category: 'Street Light Problems',
      priority: 'medium',
      ai_suggested_priority: 'high',
      priority_approved: true,
      status: 'Assigned',
      location_name: 'Adyar',
      address: 'Canal Bank Road, Gandhi Nagar, Adyar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      latitude: 13.0067,
      longitude: 80.2565,
      contact_name: citizenUser.full_name,
      contact_phone: citizenUser.phone,
      contact_email: citizenUser.email,
      admin_remarks: 'Assigned for evening feeder inspection.',
      due_at: new Date(now + 48 * 3600 * 1000),
      is_seed: true,
      created_at: new Date(now - 24 * 3600 * 1000),
    });

    await ComplaintStatusHistory.insertMany([
      { complaint_id: c3._id, previous_status: null, new_status: 'Submitted', updated_by: citizenUser._id, remarks: 'Complaint submitted.' },
      { complaint_id: c3._id, previous_status: 'Submitted', new_status: 'Assigned', updated_by: adminUser._id, remarks: 'Assigned to Electrical Department.' },
    ]);

    const c4 = await Complaint.create({
      complaint_code: await getNextComplaintCode(),
      citizen_id: citizenUser._id,
      title: 'Stormwater drain grating broken near market entrance',
      description: 'Damaged drain cover causing stagnant water near vegetable stalls.',
      category: 'Drainage Problems',
      priority: 'high',
      ai_suggested_priority: 'high',
      priority_approved: false,
      status: 'Submitted',
      location_name: 'Mylapore',
      address: 'Luz Church Road, Mylapore',
      city: 'Chennai',
      state: 'Tamil Nadu',
      latitude: 13.0338,
      longitude: 80.2677,
      contact_name: citizenUser.full_name,
      contact_phone: citizenUser.phone,
      contact_email: citizenUser.email,
      due_at: new Date(now + 40 * 3600 * 1000),
      is_seed: true,
      created_at: new Date(now - 6 * 3600 * 1000),
    });

    await ComplaintStatusHistory.create({
      complaint_id: c4._id,
      previous_status: null,
      new_status: 'Submitted',
      updated_by: citizenUser._id,
      remarks: 'Complaint submitted.',
    });
  }
}
