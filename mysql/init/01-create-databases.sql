CREATE DATABASE IF NOT EXISTS `savejoke`;
CREATE DATABASE IF NOT EXISTS `chatbot`;

CREATE USER IF NOT EXISTS 'savejoke'@'%' IDENTIFIED BY 'savejoke';
CREATE USER IF NOT EXISTS 'chatbot'@'%' IDENTIFIED BY 'chatbot';

ALTER USER 'savejoke'@'%' IDENTIFIED BY 'savejoke';
ALTER USER 'chatbot'@'%' IDENTIFIED BY 'chatbot';

GRANT ALL PRIVILEGES ON `savejoke`.* TO 'savejoke'@'%';
GRANT ALL PRIVILEGES ON `chatbot`.* TO 'chatbot'@'%';

FLUSH PRIVILEGES;
