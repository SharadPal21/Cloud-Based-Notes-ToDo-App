# CV project entry — CloudNotes & To-Do

**CloudNotes & To-Do | Full-Stack Cloud Application**
**Technologies:** React, Java 21, Spring Boot, Spring Security, JWT, MySQL, AWS EC2, Amazon S3, IAM, Nginx, Linux, systemd

- Built a full-stack notes and task-management application with React and Spring Boot, supporting authenticated users and user-scoped notes and tasks.
- Implemented JWT-based authentication with Spring Security and BCrypt password hashing.
- Deployed the React frontend and Spring Boot API on AWS EC2, using Nginx for HTTPS delivery and API reverse proxying, with MySQL hosted on the instance.
- Configured scheduled MySQL backups using `mysqldump`, gzip, systemd timers, and a private Amazon S3 bucket; used an EC2 IAM role for restricted S3 access.
- Verified backup upload and download integrity and confirmed that the backup includes the `notes`, `todos`, and `users` tables.

**Portfolio note:** Keep these bullets factual. Do not claim RDS, load balancing, Auto Scaling, high availability, or a completed restore drill unless those features are implemented and tested.
