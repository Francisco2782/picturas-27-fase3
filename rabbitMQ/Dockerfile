# Use the official RabbitMQ image as the base image
FROM rabbitmq:4.0.5-management

# Expose RabbitMQ ports
EXPOSE 5672 15672

# Copy RabbitMQ definitions file
COPY definitions.json /etc/rabbitmq/definitions.json
COPY rabbitmq.conf /etc/rabbitmq/rabbitmq.conf

COPY start.sh /usr/local/bin/picturas-start
ENTRYPOINT ["sh", "/usr/local/bin/picturas-start"]
CMD ["rabbitmq-server"]

