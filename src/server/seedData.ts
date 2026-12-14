export interface SeedCabor {
  name: string;
  description: string;
  components: Array<{ code: string; name: string; description: string }>;
}

export interface SeedStudent {
  name: string;
  gender: 'L' | 'P';
  classLevel: '7' | '8';
  caborName: string;
  fitness?: {
    lari_600m?: string;
    lari_40m?: string;
    push_up?: string;
    sit_up?: string;
    back_up?: string;
  };
}

export const SEED_CABOR: SeedCabor[] = [
  {
    name: 'Bola Voli',
    description: 'Pembinaan teknik dasar dan strategi permainan Bola Voli.',
    components: [
      { code: 'BV-01', name: 'Passing Bawah', description: 'melakukan teknik passing bawah dengan sikap dan perkenaan bola yang tepat' },
      { code: 'BV-02', name: 'Passing Atas', description: 'melakukan teknik passing atas secara akurat dan terkontrol' },
      { code: 'BV-03', name: 'Servis', description: 'melakukan teknik servis bawah maupun servis atas melewati net ke area sasaran' },
      { code: 'BV-04', name: 'Smash', description: 'melakukan teknik pukulan smash dengan awalan, tolakan, dan pukulan yang kuat' },
      { code: 'BV-05', name: 'Blocking', description: 'melakukan teknik bendungan (blocking) di depan net dengan waktu lompatan yang tepat' },
      { code: 'BV-06', name: 'Posisi Pemain Setter', description: 'memainkan peran pengumpan (setter) dan pengaturan pola serangan tim' },
    ],
  },
  {
    name: 'Sepak Bola',
    description: 'Pembinaan teknik dasar, taktik, dan posisi penjaga gawang Sepak Bola.',
    components: [
      { code: 'SB-01', name: 'Passing', description: 'melakukan umpan pendek (passing) dengan akurasi dan kontrol arah yang baik' },
      { code: 'SB-02', name: 'Long Passing', description: 'melakukan umpan jarak jauh (long passing) ke sasaran dengan tenaga terukur' },
      { code: 'SB-03', name: 'Dribbling', description: 'menggiring bola (dribbling) melewati rintangan dengan kelincahan dan penguasaan bola' },
      { code: 'SB-04', name: 'Shooting', description: 'melakukan tendangan ke arah gawang (shooting) dengan kekuatan dan ketepatan sasaran' },
      { code: 'SB-05', name: 'Heading', description: 'melakukan sundulan bola (heading) dengan teknik tolakan dan arah yang benar' },
      { code: 'SB-06', name: 'Controlball', description: 'menghentikan dan menguasai bola (controlball) dari berbagai arah datangnya bola' },
      { code: 'SB-07', name: 'Juggling', description: 'menjaga bola tetap di udara (juggling) dengan koordinasi kaki dan keseimbangan tubuh' },
      { code: 'SB-08', name: 'Tangkapan Atas', description: 'melakukan teknik tangkapan bola atas dengan posisi tangan dan lompatan yang aman' },
      { code: 'SB-09', name: 'Tangkapan Bawah', description: 'melakukan teknik tangkapan bola datar/bawah dengan sikap tubuh yang benar' },
      { code: 'SB-10', name: 'Positioning GK', description: 'menempatkan posisi penjaga gawang (positioning) membaca arah serangan lawan' },
    ],
  },
  {
    name: 'Pencak Silat',
    description: 'Pembinaan teknik dasar bela diri dan jurus tunggal Pencak Silat.',
    components: [
      { code: 'PS-01', name: 'Sikap Pasang', description: 'menampilkan sikap pasang dengan keseimbangan, kuda-kuda, dan kesiagaan yang baik' },
      { code: 'PS-02', name: 'Pola Langkah', description: 'melakukan pola langkah berbagai arah dengan kelincahan dan ketepatan tumpuan' },
      { code: 'PS-03', name: 'Pukulan Dasar', description: 'melakukan teknik pukulan dasar dengan sasaran, kecepatan, dan tarikan yang benar' },
      { code: 'PS-04', name: 'Tendangan Dasar', description: 'melakukan teknik tendangan dasar dengan keseimbangan dan kekuatan tungkai yang baik' },
      { code: 'PS-05', name: 'Tangkisan', description: 'melakukan teknik tangkisan untuk menahan serangan lawan secara efektif' },
      { code: 'PS-06', name: 'Elakan dan Hindaran', description: 'melakukan gerakan elakan dan hindaran secara tangkas tanpa kehilangan keseimbangan' },
      { code: 'PS-07', name: 'Bantingan dan Guntingan', description: 'melakukan teknik bantingan dan guntingan sesuai kaidah keselamatan dan aturan' },
      { code: 'PS-08', name: 'Jurus Tunggal Tangan Kosong', description: 'memperagakan rangkaian jurus tunggal tangan kosong dengan mantap dan serasi' },
      { code: 'PS-09', name: 'Jurus Tunggal Golok', description: 'memperagakan rangkaian jurus tunggal bersenjata golok dengan penguasaan gerak yang baik' },
      { code: 'PS-10', name: 'Jurus Tunggal Toyak', description: 'memperagakan rangkaian jurus tunggal bersenjata toyak secara luwes dan bertenaga' },
    ],
  },
  {
    name: 'Bulu Tangkis',
    description: 'Pembinaan teknik pukulan dasar dan variasi serangan Bulu Tangkis.',
    components: [
      { code: 'BT-01', name: 'Servis', description: 'melakukan servis pendek maupun servis panjang dengan penempatan shuttlecock yang akurat' },
      { code: 'BT-02', name: 'Smash', description: 'melakukan pukulan smash tajam dan bertenaga ke area permainan lawan' },
      { code: 'BT-03', name: 'Drop Shot', description: 'melakukan pukulan drop shot halus yang jatuh dekat net lawan' },
      { code: 'BT-04', name: 'Drive', description: 'melakukan pukulan drive cepat dan mendatar dalam reli permainan' },
      { code: 'BT-05', name: 'Lob Shot', description: 'melakukan pukulan lob jauh ke garis belakang dengan tinggi lintasan yang tepat' },
    ],
  },
  {
    name: 'Karate',
    description: 'Pembinaan kihon, teknik pukulan/tendangan, dan kombinasi gerakan Karate.',
    components: [
      { code: 'KR-01', name: 'Kuda-kuda', description: 'membentuk posisi kuda-kuda (dachi) yang kokoh, rendah, dan seimbang' },
      { code: 'KR-02', name: 'Teknik Pukulan', description: 'melakukan teknik pukulan (tsuki) dengan fokus tenaga dan ketepatan sasaran' },
      { code: 'KR-03', name: 'Teknik Tangkisan', description: 'melakukan teknik tangkisan (uke) dengan sudut dan kekuatan lengan yang tepat' },
      { code: 'KR-04', name: 'Teknik Tendangan', description: 'melakukan teknik tendangan (geri) dengan ayunan pinggul dan keseimbangan tubuh' },
      { code: 'KR-05', name: 'Teknik Dasar Tendangan', description: 'menguasai teknik dasar tendangan bertahap dengan kontrol kaki yang baik' },
      { code: 'KR-06', name: 'Gerakan Gabungan Tangan', description: 'mengombinasikan gerakan pukulan dan tangkisan tangan secara berkesinambungan' },
      { code: 'KR-07', name: 'Gerakan Gabungan Kaki', description: 'mengombinasikan variasi langkah dan tendangan kaki dengan ritme teratur' },
      { code: 'KR-08', name: 'Gerakan Gabungan Tangan dan Kaki', description: 'memadukan teknik serangan tangan dan tendangan kaki secara harmonis' },
      { code: 'KR-09', name: 'Gerakan Perubahan Kuda-kuda', description: 'melakukan perpindahan dan perubahan kuda-kuda dengan cepat serta stabil' },
      { code: 'KR-10', name: 'Kamae-te Kizame Zuki', description: 'melakukan teknik Kamae-te Kizame Zuki tahap 1 dengan tolakan depan yang cepat' },
      { code: 'KR-11', name: 'Kamae-te Gyaku Zuki', description: 'melakukan teknik Kamae-te Gyaku Zuki tahap 1 dengan rotasi pinggul yang tepat' },
      { code: 'KR-12', name: 'Kamae-te Kizame Zuki (Lanjutan)', description: 'melakukan teknik Kamae-te Kizame Zuki lanjutan dengan ketajaman reaksi dan jangkauan' },
      { code: 'KR-13', name: 'Kamae-te Kizame Zuki + Mawashi Geri', description: 'mengombinasikan Kamae-te Kizame Zuki dilanjutkan tendangan Mawashi Geri secara akurat' },
      { code: 'KR-14', name: 'Kamae-te Gyaku Zuki + Mawashi Geri', description: 'mengombinasikan Kamae-te Gyaku Zuki dilanjutkan tendangan Mawashi Geri dengan bertenaga' },
      { code: 'KR-15', name: 'Kamae-te Gyaku Zuki + Ura Mawashi Geri', description: 'mengombinasikan Kamae-te Gyaku Zuki dilanjutkan tendangan Ura Mawashi Geri secara terkendali' },
    ],
  },
];

export const SEED_STUDENTS: SeedStudent[] = [
  // BOLA VOLI - KELAS 8 (PUTRI)
  { name: 'CHOERUNNISA YANDHA AFIFAH', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:09', lari_40m: '8,41', push_up: '56', sit_up: '57', back_up: '78' } },
  { name: 'ADELIA SYAKILA NAZWA', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:03', lari_40m: '7,84', push_up: '55', sit_up: '20', back_up: '60' } },
  { name: 'ZAHRINA NUR NAFISHA', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:05', lari_40m: '7,86', push_up: '58', sit_up: '50', back_up: '80' } },
  { name: 'NASZYLA AULIA DITA', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:59', lari_40m: '8,16', push_up: '40', sit_up: '55', back_up: '70' } },
  { name: 'NHAZILA SYAFA RESQITA BILQIS AL MAHRUDI', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:56', lari_40m: '7,66', push_up: '51', sit_up: '55', back_up: '70' } },
  { name: 'RANIA DWI RAMADHANI', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:12', lari_40m: '7,56', push_up: '31', sit_up: '42', back_up: '80' } },
  { name: 'SHAFIRA CALLYSTA PUTRI', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:10', lari_40m: '8,1', push_up: '32', sit_up: '38', back_up: '77' } },
  { name: 'INDRI DWI ASTUTI', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:11', lari_40m: '7,87', push_up: '60', sit_up: '45', back_up: '80' } },
  { name: 'LAELATUL LATIFAH', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:56', lari_40m: '7,62', push_up: '76', sit_up: '43', back_up: '83' } },
  { name: 'AYU DWI NINGTYAS', gender: 'P', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:53', lari_40m: '7,5', push_up: '69', sit_up: '67', back_up: '87' } },

  // BOLA VOLI - KELAS 8 (PUTRA)
  { name: 'ADITIA NURROHMAN', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:50', lari_40m: '7,77', push_up: '50', sit_up: '40', back_up: '75' } },
  { name: 'ARKAAN NUR SYAQIF', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:43', lari_40m: '6,59', push_up: '48', sit_up: '56', back_up: '60' } },
  { name: 'DAWLA DZIA', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:52', lari_40m: '7,88', push_up: '41', sit_up: '52', back_up: '82' } },
  { name: 'NIZAM ALI ROYAN', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:36', lari_40m: '6,7', push_up: '46', sit_up: '51', back_up: '88' } },
  { name: 'NOVAL SETIAWAN PUTRA', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:50', lari_40m: '6,84', push_up: '40', sit_up: '31', back_up: '65' } },
  { name: 'RAMA FAEYZA AL FARIZI', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:55', lari_40m: '6,95', push_up: '47', sit_up: '52', back_up: '71' } },
  { name: 'REIHAN MIRZA TAMAM', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:47', lari_40m: '7,52', push_up: '55', sit_up: '50', back_up: '80' } },
  { name: 'ROHMAT RASYID AL HAFIZ', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '2:16', lari_40m: '8,46', push_up: '26', sit_up: '33', back_up: '70' } },
  { name: 'SATRIA ARKA PERMANA', gender: 'L', classLevel: '8', caborName: 'Bola Voli', fitness: { lari_600m: '1:52', lari_40m: '7,88', push_up: '48', sit_up: '40', back_up: '92' } },
  { name: 'SYAFI AULIA RIZKI', gender: 'L', classLevel: '8', caborName: 'Bola Voli' },

  // BOLA VOLI - KELAS 7 (PUTRI)
  { name: 'AQILA AULIA ANINDIA', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '2:12', lari_40m: '7,9', push_up: '59', sit_up: '35', back_up: '70' } },
  { name: 'ASYIRA DWI MUAZARA ULFA', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '2:06', lari_40m: '8,38', push_up: '71', sit_up: '53', back_up: '90' } },
  { name: 'DARA DWI APRILIA', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '2:13', lari_40m: '9,02', push_up: '35', sit_up: '44', back_up: '84' } },
  { name: 'DWI AYU SUJANAH', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:56', lari_40m: '7,53', push_up: '35', sit_up: '38', back_up: '60' } },
  { name: 'KEISHA NABILA PUTRI', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '2:11', lari_40m: '7,55', push_up: '36', sit_up: '61', back_up: '92' } },
  { name: 'MUTIARA ANINNDYA PUTRI', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '2:14', lari_40m: '7,27', push_up: '35', sit_up: '42', back_up: '63' } },
  { name: 'MUTIARA APRILIA RAHMAWATI', gender: 'P', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '2:05', lari_40m: '8,31', push_up: '39', sit_up: '42', back_up: '70' } },

  // BOLA VOLI - KELAS 7 (PUTRA)
  { name: 'AMMAR RAASYID', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:48', lari_40m: '8,59', push_up: '27', sit_up: '37', back_up: '85' } },
  { name: 'ASKANIO DEKA SAPUTRA', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:53', lari_40m: '7,04', push_up: '31', sit_up: '32', back_up: '58' } },
  { name: 'FAIZ JULIAN RAMADAN', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:46', lari_40m: '7,18', push_up: '30', sit_up: '40', back_up: '80' } },
  { name: 'FAUZI NUR ROCHMAN', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:52', lari_40m: '8,17', push_up: '30', sit_up: '35', back_up: '54' } },
  { name: 'HANIF MUAMAR', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:46', lari_40m: '7,16', push_up: '40', sit_up: '55', back_up: '85' } },
  { name: 'IGOR PRATAMA PUTRA', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:42', lari_40m: '6,49', push_up: '41', sit_up: '41', back_up: '70' } },
  { name: 'IKMALUL HADI PRASETIYO', gender: 'L', classLevel: '7', caborName: 'Bola Voli', fitness: { lari_600m: '1:51', lari_40m: '7,73', push_up: '25', sit_up: '45', back_up: '87' } },

  // SEPAK BOLA - KELAS 8 (PUTRA)
  { name: 'ACHMAD SHAUQY MUBARAK', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:30', lari_40m: '5,95', push_up: '30', sit_up: '50', back_up: '80' } },
  { name: 'DWIPA ARYA CANDRA', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:40', lari_40m: '6,84', push_up: '37', sit_up: '45', back_up: '103' } },
  { name: 'JOHNSONS IFAN MAOLANA', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:41', lari_40m: '7', push_up: '52', sit_up: '50', back_up: '104' } },
  { name: 'REZA', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:51', lari_40m: '6,8', push_up: '35', sit_up: '50', back_up: '85' } },
  { name: 'KINZA ALHAM HUSNI', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:34', lari_40m: '6,57', push_up: '40', sit_up: '42', back_up: '95' } },
  { name: 'RAFADHAN ARLAN ARTHALLA', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:45', lari_40m: '7,53', push_up: '50', sit_up: '56', back_up: '88' } },
  { name: 'RIDHO LUTFAN NAFIS', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:35', lari_40m: '6,44', push_up: '45', sit_up: '38', back_up: '93' } },
  { name: 'RIZKI DWI MUAFIDHIN', gender: 'L', classLevel: '8', caborName: 'Sepak Bola', fitness: { lari_600m: '1:32', lari_40m: '6,3', push_up: '40', sit_up: '55', back_up: '78' } },

  // SEPAK BOLA - KELAS 7 (PUTRA)
  { name: 'ARSAKA VIRENDRA SHAFWAN', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:47', lari_40m: '7,02', push_up: '45', sit_up: '35', back_up: '73' } },
  { name: 'AZIAN HAFIZH ANDRIANSYAH', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:44', lari_40m: '8,2', push_up: '47', sit_up: '38', back_up: '70' } },
  { name: 'DAFFA ARYA GHOSSAN', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:35', lari_40m: '6,92', push_up: '51', sit_up: '45', back_up: '71' } },
  { name: 'FABIAN MACHERANO', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:40', lari_40m: '6,99', push_up: '28', sit_up: '30', back_up: '75' } },
  { name: 'HAIKAL PUTRA SETIAWAN', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:56', lari_40m: '7,55', push_up: '48', sit_up: '50', back_up: '90' } },
  { name: 'KEVIN PUTRA DWIANTORO', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:36', lari_40m: '7,53', push_up: '38', sit_up: '47', back_up: '90' } },
  { name: 'KRISBIAN TRESNADI PUTRA', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:46', lari_40m: '7,63', push_up: '35', sit_up: '43', back_up: '100' } },
  { name: 'MUHAMMAD ARKAN DINASTI', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:30', lari_40m: '7,3', push_up: '35', sit_up: '48', back_up: '69' } },
  { name: 'NAUFAL AFKAR IDIAN', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:37', lari_40m: '6,57', push_up: '46', sit_up: '40', back_up: '70' } },
  { name: 'RAIHAN NAUFAL ATTAYA', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:48', lari_40m: '8,01', push_up: '36', sit_up: '36', back_up: '100' } },
  { name: 'VICTORY AQILLA SHIDNY', gender: 'L', classLevel: '7', caborName: 'Sepak Bola', fitness: { lari_600m: '1:44', lari_40m: '7,63', push_up: '25', sit_up: '26', back_up: '70' } },

  // KARATE - KELAS 7
  { name: 'ALMIRA MARITZA PUTRI', gender: 'P', classLevel: '7', caborName: 'Karate', fitness: { lari_600m: '2:09', lari_40m: '8,34', push_up: '38', sit_up: '45', back_up: '78' } },
  { name: 'FARZANA AYUNINDYA', gender: 'P', classLevel: '7', caborName: 'Karate', fitness: { lari_600m: '1:50', lari_40m: '7,41', push_up: '55', sit_up: '32', back_up: '76' } },
  { name: 'NAURA AZZAHWA', gender: 'P', classLevel: '7', caborName: 'Karate', fitness: { lari_600m: '1:50', lari_40m: '6,88', push_up: '52', sit_up: '56', back_up: '79' } },
  { name: 'SOFIE SALSABILA', gender: 'P', classLevel: '7', caborName: 'Karate', fitness: { lari_600m: '1:55', lari_40m: '7,96', push_up: '50', sit_up: '46', back_up: '70' } },
  { name: 'DHEFAR FATTAN MUBINA', gender: 'L', classLevel: '7', caborName: 'Karate', fitness: { lari_600m: '1:42', lari_40m: '6,8', push_up: '36', sit_up: '42', back_up: '72' } },

  // PENCAK SILAT & BULU TANGKIS (sisa siswa dari Kebugaran Putra & Putri)
  { name: 'GINANJAR WISNU SAPUTRO', gender: 'L', classLevel: '8', caborName: 'Pencak Silat', fitness: { lari_600m: '1:47', lari_40m: '7,11', push_up: '51', sit_up: '45', back_up: '100' } },
  { name: 'INTAN PRHILIAN', gender: 'P', classLevel: '8', caborName: 'Pencak Silat', fitness: { lari_600m: '2:19', lari_40m: '8,52', push_up: '50', sit_up: '41', back_up: '79' } },
  { name: 'TIARA ZAHSY SALSABILLA', gender: 'P', classLevel: '8', caborName: 'Pencak Silat', fitness: { lari_40m: '8,91', push_up: '37', sit_up: '26', back_up: '83' } },
  { name: 'AINAYYA FATHIYYATUROHMA', gender: 'P', classLevel: '8', caborName: 'Bulu Tangkis', fitness: { lari_600m: '1:54', lari_40m: '7,95', push_up: '75', sit_up: '63', back_up: '91' } },
  { name: 'ZAAFIRAH AZ-ZAHRAA ANDREAN', gender: 'P', classLevel: '7', caborName: 'Bulu Tangkis', fitness: { lari_600m: '1:56', lari_40m: '8,08', push_up: '59', sit_up: '42', back_up: '90' } },
  { name: 'BENING QUEEN SHE', gender: 'P', classLevel: '7', caborName: 'Bulu Tangkis', fitness: { lari_600m: '2:11', lari_40m: '8,99', push_up: '38', sit_up: '69', back_up: '99' } },
];

export function generateRunRubricRows(
  key: 'lari_600m' | 'lari_40m',
  gender: 'L' | 'P'
): Array<{ score: number; threshold_seconds: number }> {
  const rows: Array<{ score: number; threshold_seconds: number }> = [];
  if (key === 'lari_600m' && gender === 'L') {
    for (let score = 100; score >= 50; score--) {
      const sec = score === 50 ? 209 : 108 + (100 - score) * 2;
      rows.push({ score, threshold_seconds: sec });
    }
  } else if (key === 'lari_600m' && gender === 'P') {
    for (let score = 100; score >= 50; score--) {
      const sec = score === 50 ? 291 : 89 + (100 - score) * 4;
      rows.push({ score, threshold_seconds: sec });
    }
  } else if (key === 'lari_40m' && gender === 'L') {
    for (let score = 100; score >= 50; score--) {
      const sec = Math.round((4.9 + (100 - score) * 0.1) * 10) / 10;
      rows.push({ score, threshold_seconds: sec });
    }
  } else {
    // lari_40m Putri: 5.2 (100) to 7.0 (82) step 0.1, then 7.2 (81) to 13.4 (50) step 0.2
    for (let score = 100; score >= 50; score--) {
      let sec: number;
      if (score >= 82) {
        sec = Math.round((5.2 + (100 - score) * 0.1) * 10) / 10;
      } else {
        sec = Math.round((7.2 + (81 - score) * 0.2) * 10) / 10;
      }
      rows.push({ score, threshold_seconds: sec });
    }
  }
  return rows;
}
