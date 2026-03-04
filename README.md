# Self-Assessment — Architecture Checkpoint (Bagian 2.3)

Dokumen ini menjawab pertanyaan reflektif terkait dekomposisi arsitektur SuiLens dari monolit menjadi mikroservis, sesuai dengan Bagian 2.3 pada spesifikasi tugas .

---

## 1. Mengapa Order Service tidak bisa langsung melakukan query ke tabel `lenses` dalam versi mikroservis?

Dalam arsitektur mikroservis, setiap layanan memiliki database yang terpisah dan dimiliki secara eksklusif oleh layanan tersebut. Prinsip ini dikenal sebagai *database per service*.

Catalog Service memiliki dan mengelola tabel `lenses`, sedangkan Order Service hanya memiliki akses ke database miliknya sendiri yang menyimpan data pesanan. Order Service tidak diperbolehkan mengakses database Catalog Service secara langsung karena:

* Skema database merupakan detail implementasi internal layanan.
* Akses langsung akan menciptakan tight coupling antar layanan.
* Perubahan skema pada Catalog Service dapat merusak Order Service.
* Independensi deployment dan skalabilitas menjadi terganggu.

Sebagai gantinya, Order Service berkomunikasi dengan Catalog Service melalui HTTP request (sinkron) untuk mendapatkan data lensa yang dibutuhkan. Pendekatan ini menjaga loose coupling dan batas layanan tetap jelas.

---

## 2. Apa yang terjadi pada event di RabbitMQ jika tidak ada consumer yang berjalan? Apa yang terjadi ketika consumer mulai berjalan kembali?

Ketika tidak ada consumer yang berjalan, event yang dipublikasikan ke RabbitMQ tetap tersimpan di dalam queue, selama:

* Queue dikonfigurasi sebagai `durable`.
* Pesan dikirim sebagai `persistent`.

RabbitMQ tidak menghapus pesan sampai pesan tersebut di-*acknowledge* oleh consumer. Hal ini memungkinkan sistem mempertahankan pesan selama terjadi downtime pada layanan consumer.

Ketika consumer mulai berjalan kembali:

* RabbitMQ akan mengirimkan pesan-pesan yang tertunda.
* Consumer memproses pesan tersebut.
* Setelah berhasil diproses, pesan di-*ack* dan dihapus dari queue.

Mekanisme ini mendukung *at-least-once delivery* dan meningkatkan ketahanan sistem dalam arsitektur event-driven.

---

## 3. Mengapa kita menyimpan `lensSnapshot` dalam record pesanan alih-alih memanggil Catalog Service setiap kali membutuhkan detail lensa?

Dalam mikroservis, tidak ada join lintas database. Oleh karena itu, kita menggunakan strategi duplikasi data melalui penyimpanan `lensSnapshot` pada saat pembuatan pesanan.

Alasan utama pendekatan ini:

1. Konsistensi historis
   Jika harga atau detail lensa berubah di Catalog Service, pesanan lama tetap mencerminkan kondisi saat transaksi dilakukan.

2. Mengurangi runtime coupling
   Order Service tidak perlu memanggil Catalog Service setiap kali ingin menampilkan detail pesanan.

3. Ketahanan sistem
   Jika Catalog Service tidak tersedia, data pesanan tetap dapat diakses karena sudah menyimpan snapshot.

4. Performa
   Tidak ada tambahan network call saat membaca data pesanan.

Pendekatan ini merupakan bentuk denormalisasi yang menukar tambahan storage dengan independensi layanan dan stabilitas sistem.

---

## 4. Dalam monolit, pembuatan pesanan dan notifikasi merupakan satu transaksi atomik. Dalam mikroservis, tidak demikian. Apa yang bisa salah?

Dalam arsitektur monolitik, pembuatan pesanan dan pencatatan notifikasi berada dalam satu transaksi database. Jika salah satu gagal, seluruh transaksi di-*rollback*.

Dalam mikroservis, operasi tersebut terpisah dan melibatkan komunikasi jaringan. Beberapa skenario kegagalan yang mungkin terjadi:

1. Pesanan berhasil dibuat, tetapi event gagal dipublikasikan ke RabbitMQ.
2. Event berhasil dipublikasikan, tetapi Notification Service sedang down.
3. Notification Service menerima event, tetapi gagal memprosesnya.
4. Event diproses lebih dari sekali karena pola *at-least-once delivery*.
5. Terjadi partial failure dalam alur terdistribusi.

Kondisi ini menunjukkan bahwa mikroservis tidak memberikan jaminan transaksi ACID lintas layanan. Sistem harus dirancang dengan mempertimbangkan *eventual consistency*, retry mechanism, dan idempotensi.

---

## 5. Mengapa pemanggilan Catalog → Order bersifat sinkron, tetapi Order → Notification bersifat asinkron? Apakah dapat dibalik?

Pemanggilan dari Order Service ke Catalog Service dilakukan secara sinkron karena:

* Order Service membutuhkan validasi lensa dan harga secara real-time.
* Pengguna menunggu respons langsung sebelum pesanan dikonfirmasi.
* Konsistensi kuat diperlukan sebelum transaksi dilanjutkan.

Sebaliknya, komunikasi dari Order Service ke Notification Service dilakukan secara asinkron karena:

* Notifikasi bukan bagian kritis dari transaksi utama.
* Pembuatan pesanan tidak boleh gagal hanya karena notifikasi gagal.
* Operasi notifikasi dapat mentoleransi keterlambatan.

Secara teknis, pola ini dapat dibalik. Namun, konsekuensinya:

* Jika Catalog dipanggil secara asinkron, pengguna tidak dapat langsung mengetahui apakah pesanan berhasil.
* Jika Notification dipanggil secara sinkron, kegagalan notifikasi dapat menyebabkan kegagalan pembuatan pesanan.

Pemilihan antara komunikasi sinkron dan asinkron harus didasarkan pada kebutuhan bisnis, tingkat konsistensi yang dibutuhkan, dan toleransi terhadap kegagalan.

---

# Kesimpulan Arsitektural

Dekomposisi dari monolit ke mikroservis memberikan:

* Skalabilitas independen.
* Isolasi kesalahan.
* Fleksibilitas teknologi.
* Otonomi tim.

Namun, trade-off yang muncul meliputi:

* Kompleksitas jaringan.
* Potensi cascading failure.
* Ketiadaan transaksi ACID lintas layanan.
* Kebutuhan desain untuk eventual consistency dan idempotensi.

Arsitektur mikroservis bukan sekadar pemisahan kode, tetapi perubahan fundamental dalam cara sistem menangani data, kegagalan, dan konsistensi.
