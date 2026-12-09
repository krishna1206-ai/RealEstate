/**
 * Main cities and towns of India, by state, offered in the City list on Post requirement even when there are
 * no listings there yet. Anything not here can still be typed in.
 */
const BY_STATE: Record<string, string[]> = {
  'Tamil Nadu': [
    'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tiruppur', 'Erode', 'Vellore', 'Tirunelveli', 'Thoothukudi',
    'Thanjavur', 'Dindigul', 'Karur', 'Namakkal', 'Hosur', 'Kanchipuram', 'Chengalpattu', 'Tiruvallur', 'Tambaram', 'Avadi',
    'Cuddalore', 'Villupuram', 'Nagercoil', 'Kumbakonam', 'Pollachi', 'Ooty', 'Kodaikanal', 'Karaikudi', 'Sivakasi', 'Rajapalayam',
    'Pudukkottai', 'Nagapattinam', 'Mayiladuthurai', 'Krishnagiri', 'Dharmapuri', 'Tiruvannamalai', 'Ranipet', 'Ambur', 'Gudiyatham',
    'Ramanathapuram', 'Virudhunagar', 'Theni', 'Sivaganga', 'Perambalur', 'Ariyalur', 'Kallakurichi', 'Tenkasi', 'Mettupalayam',
    'Gobichettipalayam', 'Udumalaipettai', 'Sriperumbudur', 'Maraimalai Nagar', 'Guduvanchery', 'Kovilpatti', 'Rameswaram',
  ],
  Puducherry: ['Puducherry', 'Karaikal'],
  Kerala: ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam', 'Palakkad', 'Kannur', 'Kottayam', 'Alappuzha', 'Malappuram', 'Kasaragod', 'Pathanamthitta', 'Idukki', 'Wayanad', 'Guruvayur'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Dharwad', 'Belagavi', 'Kalaburagi', 'Davanagere', 'Ballari', 'Shivamogga', 'Tumakuru', 'Udupi', 'Hassan', 'Vijayapura', 'Mandya', 'Chikkamagaluru'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Tirupati', 'Kurnool', 'Rajahmundry', 'Kakinada', 'Kadapa', 'Anantapur', 'Eluru', 'Ongole', 'Chittoor', 'Amaravati', 'Srikakulam', 'Vizianagaram'],
  Telangana: ['Hyderabad', 'Secunderabad', 'Warangal', 'Karimnagar', 'Nizamabad', 'Khammam', 'Mahbubnagar', 'Nalgonda', 'Siddipet'],
  Maharashtra: ['Mumbai', 'Navi Mumbai', 'Thane', 'Pune', 'Nagpur', 'Nashik', 'Aurangabad', 'Solapur', 'Kolhapur', 'Amravati', 'Sangli', 'Jalgaon', 'Akola', 'Latur', 'Ahmednagar', 'Satara', 'Kalyan', 'Vasai-Virar', 'Panvel', 'Lonavala'],
  Goa: ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar', 'Jamnagar', 'Junagadh', 'Anand', 'Navsari', 'Morbi', 'Bharuch', 'Vapi', 'Gandhidham'],
  Rajasthan: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner', 'Alwar', 'Bhilwara', 'Sikar', 'Bharatpur', 'Mount Abu'],
  Delhi: ['Delhi', 'New Delhi'],
  Haryana: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal', 'Rohtak', 'Hisar', 'Sonipat', 'Panchkula', 'Yamunanagar'],
  'Uttar Pradesh': ['Noida', 'Greater Noida', 'Ghaziabad', 'Lucknow', 'Kanpur', 'Agra', 'Varanasi', 'Prayagraj', 'Meerut', 'Bareilly', 'Aligarh', 'Moradabad', 'Gorakhpur', 'Jhansi', 'Mathura', 'Ayodhya'],
  Punjab: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Pathankot'],
  Chandigarh: ['Chandigarh'],
  'Himachal Pradesh': ['Shimla', 'Dharamshala', 'Manali', 'Solan', 'Mandi'],
  Uttarakhand: ['Dehradun', 'Haridwar', 'Rishikesh', 'Haldwani', 'Roorkee', 'Nainital', 'Mussoorie'],
  'Jammu and Kashmir': ['Srinagar', 'Jammu'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Rewa', 'Satna'],
  Chhattisgarh: ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg'],
  'West Bengal': ['Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri', 'Kharagpur', 'Darjeeling'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Puri', 'Sambalpur', 'Berhampur'],
  Bihar: ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Darbhanga'],
  Jharkhand: ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro'],
  Assam: ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat'],
  'North East': ['Shillong', 'Imphal', 'Agartala', 'Aizawl', 'Kohima', 'Itanagar', 'Gangtok'],
};

/** Every city above, once, in alphabetical order. */
export const INDIA_CITIES: string[] = [...new Set(Object.values(BY_STATE).flat())].sort((a, b) => a.localeCompare(b));
